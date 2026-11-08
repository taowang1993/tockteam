import { createRequire as requireForProof } from 'node:module'; const require = requireForProof(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// ../../../../../../projects/tockteam/node_modules/.pnpm/color-name@1.1.4/node_modules/color-name/index.js
var require_color_name = __commonJS({
  "../../../../../../projects/tockteam/node_modules/.pnpm/color-name@1.1.4/node_modules/color-name/index.js"(exports2, module) {
    "use strict";
    module.exports = {
      "aliceblue": [240, 248, 255],
      "antiquewhite": [250, 235, 215],
      "aqua": [0, 255, 255],
      "aquamarine": [127, 255, 212],
      "azure": [240, 255, 255],
      "beige": [245, 245, 220],
      "bisque": [255, 228, 196],
      "black": [0, 0, 0],
      "blanchedalmond": [255, 235, 205],
      "blue": [0, 0, 255],
      "blueviolet": [138, 43, 226],
      "brown": [165, 42, 42],
      "burlywood": [222, 184, 135],
      "cadetblue": [95, 158, 160],
      "chartreuse": [127, 255, 0],
      "chocolate": [210, 105, 30],
      "coral": [255, 127, 80],
      "cornflowerblue": [100, 149, 237],
      "cornsilk": [255, 248, 220],
      "crimson": [220, 20, 60],
      "cyan": [0, 255, 255],
      "darkblue": [0, 0, 139],
      "darkcyan": [0, 139, 139],
      "darkgoldenrod": [184, 134, 11],
      "darkgray": [169, 169, 169],
      "darkgreen": [0, 100, 0],
      "darkgrey": [169, 169, 169],
      "darkkhaki": [189, 183, 107],
      "darkmagenta": [139, 0, 139],
      "darkolivegreen": [85, 107, 47],
      "darkorange": [255, 140, 0],
      "darkorchid": [153, 50, 204],
      "darkred": [139, 0, 0],
      "darksalmon": [233, 150, 122],
      "darkseagreen": [143, 188, 143],
      "darkslateblue": [72, 61, 139],
      "darkslategray": [47, 79, 79],
      "darkslategrey": [47, 79, 79],
      "darkturquoise": [0, 206, 209],
      "darkviolet": [148, 0, 211],
      "deeppink": [255, 20, 147],
      "deepskyblue": [0, 191, 255],
      "dimgray": [105, 105, 105],
      "dimgrey": [105, 105, 105],
      "dodgerblue": [30, 144, 255],
      "firebrick": [178, 34, 34],
      "floralwhite": [255, 250, 240],
      "forestgreen": [34, 139, 34],
      "fuchsia": [255, 0, 255],
      "gainsboro": [220, 220, 220],
      "ghostwhite": [248, 248, 255],
      "gold": [255, 215, 0],
      "goldenrod": [218, 165, 32],
      "gray": [128, 128, 128],
      "green": [0, 128, 0],
      "greenyellow": [173, 255, 47],
      "grey": [128, 128, 128],
      "honeydew": [240, 255, 240],
      "hotpink": [255, 105, 180],
      "indianred": [205, 92, 92],
      "indigo": [75, 0, 130],
      "ivory": [255, 255, 240],
      "khaki": [240, 230, 140],
      "lavender": [230, 230, 250],
      "lavenderblush": [255, 240, 245],
      "lawngreen": [124, 252, 0],
      "lemonchiffon": [255, 250, 205],
      "lightblue": [173, 216, 230],
      "lightcoral": [240, 128, 128],
      "lightcyan": [224, 255, 255],
      "lightgoldenrodyellow": [250, 250, 210],
      "lightgray": [211, 211, 211],
      "lightgreen": [144, 238, 144],
      "lightgrey": [211, 211, 211],
      "lightpink": [255, 182, 193],
      "lightsalmon": [255, 160, 122],
      "lightseagreen": [32, 178, 170],
      "lightskyblue": [135, 206, 250],
      "lightslategray": [119, 136, 153],
      "lightslategrey": [119, 136, 153],
      "lightsteelblue": [176, 196, 222],
      "lightyellow": [255, 255, 224],
      "lime": [0, 255, 0],
      "limegreen": [50, 205, 50],
      "linen": [250, 240, 230],
      "magenta": [255, 0, 255],
      "maroon": [128, 0, 0],
      "mediumaquamarine": [102, 205, 170],
      "mediumblue": [0, 0, 205],
      "mediumorchid": [186, 85, 211],
      "mediumpurple": [147, 112, 219],
      "mediumseagreen": [60, 179, 113],
      "mediumslateblue": [123, 104, 238],
      "mediumspringgreen": [0, 250, 154],
      "mediumturquoise": [72, 209, 204],
      "mediumvioletred": [199, 21, 133],
      "midnightblue": [25, 25, 112],
      "mintcream": [245, 255, 250],
      "mistyrose": [255, 228, 225],
      "moccasin": [255, 228, 181],
      "navajowhite": [255, 222, 173],
      "navy": [0, 0, 128],
      "oldlace": [253, 245, 230],
      "olive": [128, 128, 0],
      "olivedrab": [107, 142, 35],
      "orange": [255, 165, 0],
      "orangered": [255, 69, 0],
      "orchid": [218, 112, 214],
      "palegoldenrod": [238, 232, 170],
      "palegreen": [152, 251, 152],
      "paleturquoise": [175, 238, 238],
      "palevioletred": [219, 112, 147],
      "papayawhip": [255, 239, 213],
      "peachpuff": [255, 218, 185],
      "peru": [205, 133, 63],
      "pink": [255, 192, 203],
      "plum": [221, 160, 221],
      "powderblue": [176, 224, 230],
      "purple": [128, 0, 128],
      "rebeccapurple": [102, 51, 153],
      "red": [255, 0, 0],
      "rosybrown": [188, 143, 143],
      "royalblue": [65, 105, 225],
      "saddlebrown": [139, 69, 19],
      "salmon": [250, 128, 114],
      "sandybrown": [244, 164, 96],
      "seagreen": [46, 139, 87],
      "seashell": [255, 245, 238],
      "sienna": [160, 82, 45],
      "silver": [192, 192, 192],
      "skyblue": [135, 206, 235],
      "slateblue": [106, 90, 205],
      "slategray": [112, 128, 144],
      "slategrey": [112, 128, 144],
      "snow": [255, 250, 250],
      "springgreen": [0, 255, 127],
      "steelblue": [70, 130, 180],
      "tan": [210, 180, 140],
      "teal": [0, 128, 128],
      "thistle": [216, 191, 216],
      "tomato": [255, 99, 71],
      "turquoise": [64, 224, 208],
      "violet": [238, 130, 238],
      "wheat": [245, 222, 179],
      "white": [255, 255, 255],
      "whitesmoke": [245, 245, 245],
      "yellow": [255, 255, 0],
      "yellowgreen": [154, 205, 50]
    };
  }
});

// ../../../../../../projects/tockteam/node_modules/.pnpm/is-arrayish@0.3.4/node_modules/is-arrayish/index.js
var require_is_arrayish = __commonJS({
  "../../../../../../projects/tockteam/node_modules/.pnpm/is-arrayish@0.3.4/node_modules/is-arrayish/index.js"(exports2, module) {
    module.exports = function isArrayish(obj) {
      if (!obj || typeof obj === "string") {
        return false;
      }
      return obj instanceof Array || Array.isArray(obj) || obj.length >= 0 && (obj.splice instanceof Function || Object.getOwnPropertyDescriptor(obj, obj.length - 1) && obj.constructor.name !== "String");
    };
  }
});

// ../../../../../../projects/tockteam/node_modules/.pnpm/simple-swizzle@0.2.4/node_modules/simple-swizzle/index.js
var require_simple_swizzle = __commonJS({
  "../../../../../../projects/tockteam/node_modules/.pnpm/simple-swizzle@0.2.4/node_modules/simple-swizzle/index.js"(exports2, module) {
    "use strict";
    var isArrayish = require_is_arrayish();
    var concat = Array.prototype.concat;
    var slice = Array.prototype.slice;
    var swizzle = module.exports = function swizzle2(args) {
      var results = [];
      for (var i = 0, len = args.length; i < len; i++) {
        var arg = args[i];
        if (isArrayish(arg)) {
          results = concat.call(results, slice.call(arg));
        } else {
          results.push(arg);
        }
      }
      return results;
    };
    swizzle.wrap = function(fn) {
      return function() {
        return fn(swizzle(arguments));
      };
    };
  }
});

// ../../../../../../projects/tockteam/node_modules/.pnpm/color-string@1.9.1/node_modules/color-string/index.js
var require_color_string = __commonJS({
  "../../../../../../projects/tockteam/node_modules/.pnpm/color-string@1.9.1/node_modules/color-string/index.js"(exports2, module) {
    var colorNames = require_color_name();
    var swizzle = require_simple_swizzle();
    var hasOwnProperty = Object.hasOwnProperty;
    var reverseNames = /* @__PURE__ */ Object.create(null);
    for (name in colorNames) {
      if (hasOwnProperty.call(colorNames, name)) {
        reverseNames[colorNames[name]] = name;
      }
    }
    var name;
    var cs = module.exports = {
      to: {},
      get: {}
    };
    cs.get = function(string) {
      var prefix = string.substring(0, 3).toLowerCase();
      var val;
      var model;
      switch (prefix) {
        case "hsl":
          val = cs.get.hsl(string);
          model = "hsl";
          break;
        case "hwb":
          val = cs.get.hwb(string);
          model = "hwb";
          break;
        default:
          val = cs.get.rgb(string);
          model = "rgb";
          break;
      }
      if (!val) {
        return null;
      }
      return { model, value: val };
    };
    cs.get.rgb = function(string) {
      if (!string) {
        return null;
      }
      var abbr = /^#([a-f0-9]{3,4})$/i;
      var hex2 = /^#([a-f0-9]{6})([a-f0-9]{2})?$/i;
      var rgba2 = /^rgba?\(\s*([+-]?\d+)(?=[\s,])\s*(?:,\s*)?([+-]?\d+)(?=[\s,])\s*(?:,\s*)?([+-]?\d+)\s*(?:[,|\/]\s*([+-]?[\d\.]+)(%?)\s*)?\)$/;
      var per = /^rgba?\(\s*([+-]?[\d\.]+)\%\s*,?\s*([+-]?[\d\.]+)\%\s*,?\s*([+-]?[\d\.]+)\%\s*(?:[,|\/]\s*([+-]?[\d\.]+)(%?)\s*)?\)$/;
      var keyword = /^(\w+)$/;
      var rgb = [0, 0, 0, 1];
      var match;
      var i;
      var hexAlpha;
      if (match = string.match(hex2)) {
        hexAlpha = match[2];
        match = match[1];
        for (i = 0; i < 3; i++) {
          var i2 = i * 2;
          rgb[i] = parseInt(match.slice(i2, i2 + 2), 16);
        }
        if (hexAlpha) {
          rgb[3] = parseInt(hexAlpha, 16) / 255;
        }
      } else if (match = string.match(abbr)) {
        match = match[1];
        hexAlpha = match[3];
        for (i = 0; i < 3; i++) {
          rgb[i] = parseInt(match[i] + match[i], 16);
        }
        if (hexAlpha) {
          rgb[3] = parseInt(hexAlpha + hexAlpha, 16) / 255;
        }
      } else if (match = string.match(rgba2)) {
        for (i = 0; i < 3; i++) {
          rgb[i] = parseInt(match[i + 1], 0);
        }
        if (match[4]) {
          if (match[5]) {
            rgb[3] = parseFloat(match[4]) * 0.01;
          } else {
            rgb[3] = parseFloat(match[4]);
          }
        }
      } else if (match = string.match(per)) {
        for (i = 0; i < 3; i++) {
          rgb[i] = Math.round(parseFloat(match[i + 1]) * 2.55);
        }
        if (match[4]) {
          if (match[5]) {
            rgb[3] = parseFloat(match[4]) * 0.01;
          } else {
            rgb[3] = parseFloat(match[4]);
          }
        }
      } else if (match = string.match(keyword)) {
        if (match[1] === "transparent") {
          return [0, 0, 0, 0];
        }
        if (!hasOwnProperty.call(colorNames, match[1])) {
          return null;
        }
        rgb = colorNames[match[1]];
        rgb[3] = 1;
        return rgb;
      } else {
        return null;
      }
      for (i = 0; i < 3; i++) {
        rgb[i] = clamp2(rgb[i], 0, 255);
      }
      rgb[3] = clamp2(rgb[3], 0, 1);
      return rgb;
    };
    cs.get.hsl = function(string) {
      if (!string) {
        return null;
      }
      var hsl2 = /^hsla?\(\s*([+-]?(?:\d{0,3}\.)?\d+)(?:deg)?\s*,?\s*([+-]?[\d\.]+)%\s*,?\s*([+-]?[\d\.]+)%\s*(?:[,|\/]\s*([+-]?(?=\.\d|\d)(?:0|[1-9]\d*)?(?:\.\d*)?(?:[eE][+-]?\d+)?)\s*)?\)$/;
      var match = string.match(hsl2);
      if (match) {
        var alpha = parseFloat(match[4]);
        var h = (parseFloat(match[1]) % 360 + 360) % 360;
        var s = clamp2(parseFloat(match[2]), 0, 100);
        var l = clamp2(parseFloat(match[3]), 0, 100);
        var a = clamp2(isNaN(alpha) ? 1 : alpha, 0, 1);
        return [h, s, l, a];
      }
      return null;
    };
    cs.get.hwb = function(string) {
      if (!string) {
        return null;
      }
      var hwb = /^hwb\(\s*([+-]?\d{0,3}(?:\.\d+)?)(?:deg)?\s*,\s*([+-]?[\d\.]+)%\s*,\s*([+-]?[\d\.]+)%\s*(?:,\s*([+-]?(?=\.\d|\d)(?:0|[1-9]\d*)?(?:\.\d*)?(?:[eE][+-]?\d+)?)\s*)?\)$/;
      var match = string.match(hwb);
      if (match) {
        var alpha = parseFloat(match[4]);
        var h = (parseFloat(match[1]) % 360 + 360) % 360;
        var w = clamp2(parseFloat(match[2]), 0, 100);
        var b = clamp2(parseFloat(match[3]), 0, 100);
        var a = clamp2(isNaN(alpha) ? 1 : alpha, 0, 1);
        return [h, w, b, a];
      }
      return null;
    };
    cs.to.hex = function() {
      var rgba2 = swizzle(arguments);
      return "#" + hexDouble(rgba2[0]) + hexDouble(rgba2[1]) + hexDouble(rgba2[2]) + (rgba2[3] < 1 ? hexDouble(Math.round(rgba2[3] * 255)) : "");
    };
    cs.to.rgb = function() {
      var rgba2 = swizzle(arguments);
      return rgba2.length < 4 || rgba2[3] === 1 ? "rgb(" + Math.round(rgba2[0]) + ", " + Math.round(rgba2[1]) + ", " + Math.round(rgba2[2]) + ")" : "rgba(" + Math.round(rgba2[0]) + ", " + Math.round(rgba2[1]) + ", " + Math.round(rgba2[2]) + ", " + rgba2[3] + ")";
    };
    cs.to.rgb.percent = function() {
      var rgba2 = swizzle(arguments);
      var r = Math.round(rgba2[0] / 255 * 100);
      var g = Math.round(rgba2[1] / 255 * 100);
      var b = Math.round(rgba2[2] / 255 * 100);
      return rgba2.length < 4 || rgba2[3] === 1 ? "rgb(" + r + "%, " + g + "%, " + b + "%)" : "rgba(" + r + "%, " + g + "%, " + b + "%, " + rgba2[3] + ")";
    };
    cs.to.hsl = function() {
      var hsla = swizzle(arguments);
      return hsla.length < 4 || hsla[3] === 1 ? "hsl(" + hsla[0] + ", " + hsla[1] + "%, " + hsla[2] + "%)" : "hsla(" + hsla[0] + ", " + hsla[1] + "%, " + hsla[2] + "%, " + hsla[3] + ")";
    };
    cs.to.hwb = function() {
      var hwba = swizzle(arguments);
      var a = "";
      if (hwba.length >= 4 && hwba[3] !== 1) {
        a = ", " + hwba[3];
      }
      return "hwb(" + hwba[0] + ", " + hwba[1] + "%, " + hwba[2] + "%" + a + ")";
    };
    cs.to.keyword = function(rgb) {
      return reverseNames[rgb.slice(0, 3)];
    };
    function clamp2(num, min, max) {
      return Math.min(Math.max(min, num), max);
    }
    function hexDouble(num) {
      var str = Math.round(num).toString(16).toUpperCase();
      return str.length < 2 ? "0" + str : str;
    }
  }
});

// ../../../../../../projects/tockteam/node_modules/.pnpm/color-convert@2.0.1/node_modules/color-convert/conversions.js
var require_conversions = __commonJS({
  "../../../../../../projects/tockteam/node_modules/.pnpm/color-convert@2.0.1/node_modules/color-convert/conversions.js"(exports2, module) {
    var cssKeywords = require_color_name();
    var reverseKeywords = {};
    for (const key of Object.keys(cssKeywords)) {
      reverseKeywords[cssKeywords[key]] = key;
    }
    var convert = {
      rgb: { channels: 3, labels: "rgb" },
      hsl: { channels: 3, labels: "hsl" },
      hsv: { channels: 3, labels: "hsv" },
      hwb: { channels: 3, labels: "hwb" },
      cmyk: { channels: 4, labels: "cmyk" },
      xyz: { channels: 3, labels: "xyz" },
      lab: { channels: 3, labels: "lab" },
      lch: { channels: 3, labels: "lch" },
      hex: { channels: 1, labels: ["hex"] },
      keyword: { channels: 1, labels: ["keyword"] },
      ansi16: { channels: 1, labels: ["ansi16"] },
      ansi256: { channels: 1, labels: ["ansi256"] },
      hcg: { channels: 3, labels: ["h", "c", "g"] },
      apple: { channels: 3, labels: ["r16", "g16", "b16"] },
      gray: { channels: 1, labels: ["gray"] }
    };
    module.exports = convert;
    for (const model of Object.keys(convert)) {
      if (!("channels" in convert[model])) {
        throw new Error("missing channels property: " + model);
      }
      if (!("labels" in convert[model])) {
        throw new Error("missing channel labels property: " + model);
      }
      if (convert[model].labels.length !== convert[model].channels) {
        throw new Error("channel and label counts mismatch: " + model);
      }
      const { channels, labels } = convert[model];
      delete convert[model].channels;
      delete convert[model].labels;
      Object.defineProperty(convert[model], "channels", { value: channels });
      Object.defineProperty(convert[model], "labels", { value: labels });
    }
    convert.rgb.hsl = function(rgb) {
      const r = rgb[0] / 255;
      const g = rgb[1] / 255;
      const b = rgb[2] / 255;
      const min = Math.min(r, g, b);
      const max = Math.max(r, g, b);
      const delta = max - min;
      let h;
      let s;
      if (max === min) {
        h = 0;
      } else if (r === max) {
        h = (g - b) / delta;
      } else if (g === max) {
        h = 2 + (b - r) / delta;
      } else if (b === max) {
        h = 4 + (r - g) / delta;
      }
      h = Math.min(h * 60, 360);
      if (h < 0) {
        h += 360;
      }
      const l = (min + max) / 2;
      if (max === min) {
        s = 0;
      } else if (l <= 0.5) {
        s = delta / (max + min);
      } else {
        s = delta / (2 - max - min);
      }
      return [h, s * 100, l * 100];
    };
    convert.rgb.hsv = function(rgb) {
      let rdif;
      let gdif;
      let bdif;
      let h;
      let s;
      const r = rgb[0] / 255;
      const g = rgb[1] / 255;
      const b = rgb[2] / 255;
      const v = Math.max(r, g, b);
      const diff = v - Math.min(r, g, b);
      const diffc = function(c) {
        return (v - c) / 6 / diff + 1 / 2;
      };
      if (diff === 0) {
        h = 0;
        s = 0;
      } else {
        s = diff / v;
        rdif = diffc(r);
        gdif = diffc(g);
        bdif = diffc(b);
        if (r === v) {
          h = bdif - gdif;
        } else if (g === v) {
          h = 1 / 3 + rdif - bdif;
        } else if (b === v) {
          h = 2 / 3 + gdif - rdif;
        }
        if (h < 0) {
          h += 1;
        } else if (h > 1) {
          h -= 1;
        }
      }
      return [
        h * 360,
        s * 100,
        v * 100
      ];
    };
    convert.rgb.hwb = function(rgb) {
      const r = rgb[0];
      const g = rgb[1];
      let b = rgb[2];
      const h = convert.rgb.hsl(rgb)[0];
      const w = 1 / 255 * Math.min(r, Math.min(g, b));
      b = 1 - 1 / 255 * Math.max(r, Math.max(g, b));
      return [h, w * 100, b * 100];
    };
    convert.rgb.cmyk = function(rgb) {
      const r = rgb[0] / 255;
      const g = rgb[1] / 255;
      const b = rgb[2] / 255;
      const k = Math.min(1 - r, 1 - g, 1 - b);
      const c = (1 - r - k) / (1 - k) || 0;
      const m = (1 - g - k) / (1 - k) || 0;
      const y = (1 - b - k) / (1 - k) || 0;
      return [c * 100, m * 100, y * 100, k * 100];
    };
    function comparativeDistance(x, y) {
      return (x[0] - y[0]) ** 2 + (x[1] - y[1]) ** 2 + (x[2] - y[2]) ** 2;
    }
    convert.rgb.keyword = function(rgb) {
      const reversed = reverseKeywords[rgb];
      if (reversed) {
        return reversed;
      }
      let currentClosestDistance = Infinity;
      let currentClosestKeyword;
      for (const keyword of Object.keys(cssKeywords)) {
        const value = cssKeywords[keyword];
        const distance = comparativeDistance(rgb, value);
        if (distance < currentClosestDistance) {
          currentClosestDistance = distance;
          currentClosestKeyword = keyword;
        }
      }
      return currentClosestKeyword;
    };
    convert.keyword.rgb = function(keyword) {
      return cssKeywords[keyword];
    };
    convert.rgb.xyz = function(rgb) {
      let r = rgb[0] / 255;
      let g = rgb[1] / 255;
      let b = rgb[2] / 255;
      r = r > 0.04045 ? ((r + 0.055) / 1.055) ** 2.4 : r / 12.92;
      g = g > 0.04045 ? ((g + 0.055) / 1.055) ** 2.4 : g / 12.92;
      b = b > 0.04045 ? ((b + 0.055) / 1.055) ** 2.4 : b / 12.92;
      const x = r * 0.4124 + g * 0.3576 + b * 0.1805;
      const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
      const z = r * 0.0193 + g * 0.1192 + b * 0.9505;
      return [x * 100, y * 100, z * 100];
    };
    convert.rgb.lab = function(rgb) {
      const xyz = convert.rgb.xyz(rgb);
      let x = xyz[0];
      let y = xyz[1];
      let z = xyz[2];
      x /= 95.047;
      y /= 100;
      z /= 108.883;
      x = x > 8856e-6 ? x ** (1 / 3) : 7.787 * x + 16 / 116;
      y = y > 8856e-6 ? y ** (1 / 3) : 7.787 * y + 16 / 116;
      z = z > 8856e-6 ? z ** (1 / 3) : 7.787 * z + 16 / 116;
      const l = 116 * y - 16;
      const a = 500 * (x - y);
      const b = 200 * (y - z);
      return [l, a, b];
    };
    convert.hsl.rgb = function(hsl2) {
      const h = hsl2[0] / 360;
      const s = hsl2[1] / 100;
      const l = hsl2[2] / 100;
      let t2;
      let t3;
      let val;
      if (s === 0) {
        val = l * 255;
        return [val, val, val];
      }
      if (l < 0.5) {
        t2 = l * (1 + s);
      } else {
        t2 = l + s - l * s;
      }
      const t1 = 2 * l - t2;
      const rgb = [0, 0, 0];
      for (let i = 0; i < 3; i++) {
        t3 = h + 1 / 3 * -(i - 1);
        if (t3 < 0) {
          t3++;
        }
        if (t3 > 1) {
          t3--;
        }
        if (6 * t3 < 1) {
          val = t1 + (t2 - t1) * 6 * t3;
        } else if (2 * t3 < 1) {
          val = t2;
        } else if (3 * t3 < 2) {
          val = t1 + (t2 - t1) * (2 / 3 - t3) * 6;
        } else {
          val = t1;
        }
        rgb[i] = val * 255;
      }
      return rgb;
    };
    convert.hsl.hsv = function(hsl2) {
      const h = hsl2[0];
      let s = hsl2[1] / 100;
      let l = hsl2[2] / 100;
      let smin = s;
      const lmin = Math.max(l, 0.01);
      l *= 2;
      s *= l <= 1 ? l : 2 - l;
      smin *= lmin <= 1 ? lmin : 2 - lmin;
      const v = (l + s) / 2;
      const sv = l === 0 ? 2 * smin / (lmin + smin) : 2 * s / (l + s);
      return [h, sv * 100, v * 100];
    };
    convert.hsv.rgb = function(hsv) {
      const h = hsv[0] / 60;
      const s = hsv[1] / 100;
      let v = hsv[2] / 100;
      const hi = Math.floor(h) % 6;
      const f = h - Math.floor(h);
      const p = 255 * v * (1 - s);
      const q = 255 * v * (1 - s * f);
      const t = 255 * v * (1 - s * (1 - f));
      v *= 255;
      switch (hi) {
        case 0:
          return [v, t, p];
        case 1:
          return [q, v, p];
        case 2:
          return [p, v, t];
        case 3:
          return [p, q, v];
        case 4:
          return [t, p, v];
        case 5:
          return [v, p, q];
      }
    };
    convert.hsv.hsl = function(hsv) {
      const h = hsv[0];
      const s = hsv[1] / 100;
      const v = hsv[2] / 100;
      const vmin = Math.max(v, 0.01);
      let sl;
      let l;
      l = (2 - s) * v;
      const lmin = (2 - s) * vmin;
      sl = s * vmin;
      sl /= lmin <= 1 ? lmin : 2 - lmin;
      sl = sl || 0;
      l /= 2;
      return [h, sl * 100, l * 100];
    };
    convert.hwb.rgb = function(hwb) {
      const h = hwb[0] / 360;
      let wh = hwb[1] / 100;
      let bl = hwb[2] / 100;
      const ratio = wh + bl;
      let f;
      if (ratio > 1) {
        wh /= ratio;
        bl /= ratio;
      }
      const i = Math.floor(6 * h);
      const v = 1 - bl;
      f = 6 * h - i;
      if ((i & 1) !== 0) {
        f = 1 - f;
      }
      const n = wh + f * (v - wh);
      let r;
      let g;
      let b;
      switch (i) {
        default:
        case 6:
        case 0:
          r = v;
          g = n;
          b = wh;
          break;
        case 1:
          r = n;
          g = v;
          b = wh;
          break;
        case 2:
          r = wh;
          g = v;
          b = n;
          break;
        case 3:
          r = wh;
          g = n;
          b = v;
          break;
        case 4:
          r = n;
          g = wh;
          b = v;
          break;
        case 5:
          r = v;
          g = wh;
          b = n;
          break;
      }
      return [r * 255, g * 255, b * 255];
    };
    convert.cmyk.rgb = function(cmyk) {
      const c = cmyk[0] / 100;
      const m = cmyk[1] / 100;
      const y = cmyk[2] / 100;
      const k = cmyk[3] / 100;
      const r = 1 - Math.min(1, c * (1 - k) + k);
      const g = 1 - Math.min(1, m * (1 - k) + k);
      const b = 1 - Math.min(1, y * (1 - k) + k);
      return [r * 255, g * 255, b * 255];
    };
    convert.xyz.rgb = function(xyz) {
      const x = xyz[0] / 100;
      const y = xyz[1] / 100;
      const z = xyz[2] / 100;
      let r;
      let g;
      let b;
      r = x * 3.2406 + y * -1.5372 + z * -0.4986;
      g = x * -0.9689 + y * 1.8758 + z * 0.0415;
      b = x * 0.0557 + y * -0.204 + z * 1.057;
      r = r > 31308e-7 ? 1.055 * r ** (1 / 2.4) - 0.055 : r * 12.92;
      g = g > 31308e-7 ? 1.055 * g ** (1 / 2.4) - 0.055 : g * 12.92;
      b = b > 31308e-7 ? 1.055 * b ** (1 / 2.4) - 0.055 : b * 12.92;
      r = Math.min(Math.max(0, r), 1);
      g = Math.min(Math.max(0, g), 1);
      b = Math.min(Math.max(0, b), 1);
      return [r * 255, g * 255, b * 255];
    };
    convert.xyz.lab = function(xyz) {
      let x = xyz[0];
      let y = xyz[1];
      let z = xyz[2];
      x /= 95.047;
      y /= 100;
      z /= 108.883;
      x = x > 8856e-6 ? x ** (1 / 3) : 7.787 * x + 16 / 116;
      y = y > 8856e-6 ? y ** (1 / 3) : 7.787 * y + 16 / 116;
      z = z > 8856e-6 ? z ** (1 / 3) : 7.787 * z + 16 / 116;
      const l = 116 * y - 16;
      const a = 500 * (x - y);
      const b = 200 * (y - z);
      return [l, a, b];
    };
    convert.lab.xyz = function(lab) {
      const l = lab[0];
      const a = lab[1];
      const b = lab[2];
      let x;
      let y;
      let z;
      y = (l + 16) / 116;
      x = a / 500 + y;
      z = y - b / 200;
      const y2 = y ** 3;
      const x2 = x ** 3;
      const z2 = z ** 3;
      y = y2 > 8856e-6 ? y2 : (y - 16 / 116) / 7.787;
      x = x2 > 8856e-6 ? x2 : (x - 16 / 116) / 7.787;
      z = z2 > 8856e-6 ? z2 : (z - 16 / 116) / 7.787;
      x *= 95.047;
      y *= 100;
      z *= 108.883;
      return [x, y, z];
    };
    convert.lab.lch = function(lab) {
      const l = lab[0];
      const a = lab[1];
      const b = lab[2];
      let h;
      const hr = Math.atan2(b, a);
      h = hr * 360 / 2 / Math.PI;
      if (h < 0) {
        h += 360;
      }
      const c = Math.sqrt(a * a + b * b);
      return [l, c, h];
    };
    convert.lch.lab = function(lch) {
      const l = lch[0];
      const c = lch[1];
      const h = lch[2];
      const hr = h / 360 * 2 * Math.PI;
      const a = c * Math.cos(hr);
      const b = c * Math.sin(hr);
      return [l, a, b];
    };
    convert.rgb.ansi16 = function(args, saturation = null) {
      const [r, g, b] = args;
      let value = saturation === null ? convert.rgb.hsv(args)[2] : saturation;
      value = Math.round(value / 50);
      if (value === 0) {
        return 30;
      }
      let ansi = 30 + (Math.round(b / 255) << 2 | Math.round(g / 255) << 1 | Math.round(r / 255));
      if (value === 2) {
        ansi += 60;
      }
      return ansi;
    };
    convert.hsv.ansi16 = function(args) {
      return convert.rgb.ansi16(convert.hsv.rgb(args), args[2]);
    };
    convert.rgb.ansi256 = function(args) {
      const r = args[0];
      const g = args[1];
      const b = args[2];
      if (r === g && g === b) {
        if (r < 8) {
          return 16;
        }
        if (r > 248) {
          return 231;
        }
        return Math.round((r - 8) / 247 * 24) + 232;
      }
      const ansi = 16 + 36 * Math.round(r / 255 * 5) + 6 * Math.round(g / 255 * 5) + Math.round(b / 255 * 5);
      return ansi;
    };
    convert.ansi16.rgb = function(args) {
      let color2 = args % 10;
      if (color2 === 0 || color2 === 7) {
        if (args > 50) {
          color2 += 3.5;
        }
        color2 = color2 / 10.5 * 255;
        return [color2, color2, color2];
      }
      const mult = (~~(args > 50) + 1) * 0.5;
      const r = (color2 & 1) * mult * 255;
      const g = (color2 >> 1 & 1) * mult * 255;
      const b = (color2 >> 2 & 1) * mult * 255;
      return [r, g, b];
    };
    convert.ansi256.rgb = function(args) {
      if (args >= 232) {
        const c = (args - 232) * 10 + 8;
        return [c, c, c];
      }
      args -= 16;
      let rem;
      const r = Math.floor(args / 36) / 5 * 255;
      const g = Math.floor((rem = args % 36) / 6) / 5 * 255;
      const b = rem % 6 / 5 * 255;
      return [r, g, b];
    };
    convert.rgb.hex = function(args) {
      const integer = ((Math.round(args[0]) & 255) << 16) + ((Math.round(args[1]) & 255) << 8) + (Math.round(args[2]) & 255);
      const string = integer.toString(16).toUpperCase();
      return "000000".substring(string.length) + string;
    };
    convert.hex.rgb = function(args) {
      const match = args.toString(16).match(/[a-f0-9]{6}|[a-f0-9]{3}/i);
      if (!match) {
        return [0, 0, 0];
      }
      let colorString = match[0];
      if (match[0].length === 3) {
        colorString = colorString.split("").map((char) => {
          return char + char;
        }).join("");
      }
      const integer = parseInt(colorString, 16);
      const r = integer >> 16 & 255;
      const g = integer >> 8 & 255;
      const b = integer & 255;
      return [r, g, b];
    };
    convert.rgb.hcg = function(rgb) {
      const r = rgb[0] / 255;
      const g = rgb[1] / 255;
      const b = rgb[2] / 255;
      const max = Math.max(Math.max(r, g), b);
      const min = Math.min(Math.min(r, g), b);
      const chroma = max - min;
      let grayscale;
      let hue2;
      if (chroma < 1) {
        grayscale = min / (1 - chroma);
      } else {
        grayscale = 0;
      }
      if (chroma <= 0) {
        hue2 = 0;
      } else if (max === r) {
        hue2 = (g - b) / chroma % 6;
      } else if (max === g) {
        hue2 = 2 + (b - r) / chroma;
      } else {
        hue2 = 4 + (r - g) / chroma;
      }
      hue2 /= 6;
      hue2 %= 1;
      return [hue2 * 360, chroma * 100, grayscale * 100];
    };
    convert.hsl.hcg = function(hsl2) {
      const s = hsl2[1] / 100;
      const l = hsl2[2] / 100;
      const c = l < 0.5 ? 2 * s * l : 2 * s * (1 - l);
      let f = 0;
      if (c < 1) {
        f = (l - 0.5 * c) / (1 - c);
      }
      return [hsl2[0], c * 100, f * 100];
    };
    convert.hsv.hcg = function(hsv) {
      const s = hsv[1] / 100;
      const v = hsv[2] / 100;
      const c = s * v;
      let f = 0;
      if (c < 1) {
        f = (v - c) / (1 - c);
      }
      return [hsv[0], c * 100, f * 100];
    };
    convert.hcg.rgb = function(hcg) {
      const h = hcg[0] / 360;
      const c = hcg[1] / 100;
      const g = hcg[2] / 100;
      if (c === 0) {
        return [g * 255, g * 255, g * 255];
      }
      const pure = [0, 0, 0];
      const hi = h % 1 * 6;
      const v = hi % 1;
      const w = 1 - v;
      let mg = 0;
      switch (Math.floor(hi)) {
        case 0:
          pure[0] = 1;
          pure[1] = v;
          pure[2] = 0;
          break;
        case 1:
          pure[0] = w;
          pure[1] = 1;
          pure[2] = 0;
          break;
        case 2:
          pure[0] = 0;
          pure[1] = 1;
          pure[2] = v;
          break;
        case 3:
          pure[0] = 0;
          pure[1] = w;
          pure[2] = 1;
          break;
        case 4:
          pure[0] = v;
          pure[1] = 0;
          pure[2] = 1;
          break;
        default:
          pure[0] = 1;
          pure[1] = 0;
          pure[2] = w;
      }
      mg = (1 - c) * g;
      return [
        (c * pure[0] + mg) * 255,
        (c * pure[1] + mg) * 255,
        (c * pure[2] + mg) * 255
      ];
    };
    convert.hcg.hsv = function(hcg) {
      const c = hcg[1] / 100;
      const g = hcg[2] / 100;
      const v = c + g * (1 - c);
      let f = 0;
      if (v > 0) {
        f = c / v;
      }
      return [hcg[0], f * 100, v * 100];
    };
    convert.hcg.hsl = function(hcg) {
      const c = hcg[1] / 100;
      const g = hcg[2] / 100;
      const l = g * (1 - c) + 0.5 * c;
      let s = 0;
      if (l > 0 && l < 0.5) {
        s = c / (2 * l);
      } else if (l >= 0.5 && l < 1) {
        s = c / (2 * (1 - l));
      }
      return [hcg[0], s * 100, l * 100];
    };
    convert.hcg.hwb = function(hcg) {
      const c = hcg[1] / 100;
      const g = hcg[2] / 100;
      const v = c + g * (1 - c);
      return [hcg[0], (v - c) * 100, (1 - v) * 100];
    };
    convert.hwb.hcg = function(hwb) {
      const w = hwb[1] / 100;
      const b = hwb[2] / 100;
      const v = 1 - b;
      const c = v - w;
      let g = 0;
      if (c < 1) {
        g = (v - c) / (1 - c);
      }
      return [hwb[0], c * 100, g * 100];
    };
    convert.apple.rgb = function(apple) {
      return [apple[0] / 65535 * 255, apple[1] / 65535 * 255, apple[2] / 65535 * 255];
    };
    convert.rgb.apple = function(rgb) {
      return [rgb[0] / 255 * 65535, rgb[1] / 255 * 65535, rgb[2] / 255 * 65535];
    };
    convert.gray.rgb = function(args) {
      return [args[0] / 100 * 255, args[0] / 100 * 255, args[0] / 100 * 255];
    };
    convert.gray.hsl = function(args) {
      return [0, 0, args[0]];
    };
    convert.gray.hsv = convert.gray.hsl;
    convert.gray.hwb = function(gray) {
      return [0, 100, gray[0]];
    };
    convert.gray.cmyk = function(gray) {
      return [0, 0, 0, gray[0]];
    };
    convert.gray.lab = function(gray) {
      return [gray[0], 0, 0];
    };
    convert.gray.hex = function(gray) {
      const val = Math.round(gray[0] / 100 * 255) & 255;
      const integer = (val << 16) + (val << 8) + val;
      const string = integer.toString(16).toUpperCase();
      return "000000".substring(string.length) + string;
    };
    convert.rgb.gray = function(rgb) {
      const val = (rgb[0] + rgb[1] + rgb[2]) / 3;
      return [val / 255 * 100];
    };
  }
});

// ../../../../../../projects/tockteam/node_modules/.pnpm/color-convert@2.0.1/node_modules/color-convert/route.js
var require_route = __commonJS({
  "../../../../../../projects/tockteam/node_modules/.pnpm/color-convert@2.0.1/node_modules/color-convert/route.js"(exports2, module) {
    var conversions = require_conversions();
    function buildGraph() {
      const graph = {};
      const models = Object.keys(conversions);
      for (let len = models.length, i = 0; i < len; i++) {
        graph[models[i]] = {
          // http://jsperf.com/1-vs-infinity
          // micro-opt, but this is simple.
          distance: -1,
          parent: null
        };
      }
      return graph;
    }
    function deriveBFS(fromModel) {
      const graph = buildGraph();
      const queue = [fromModel];
      graph[fromModel].distance = 0;
      while (queue.length) {
        const current = queue.pop();
        const adjacents = Object.keys(conversions[current]);
        for (let len = adjacents.length, i = 0; i < len; i++) {
          const adjacent = adjacents[i];
          const node = graph[adjacent];
          if (node.distance === -1) {
            node.distance = graph[current].distance + 1;
            node.parent = current;
            queue.unshift(adjacent);
          }
        }
      }
      return graph;
    }
    function link(from, to) {
      return function(args) {
        return to(from(args));
      };
    }
    function wrapConversion(toModel, graph) {
      const path = [graph[toModel].parent, toModel];
      let fn = conversions[graph[toModel].parent][toModel];
      let cur = graph[toModel].parent;
      while (graph[cur].parent) {
        path.unshift(graph[cur].parent);
        fn = link(conversions[graph[cur].parent][cur], fn);
        cur = graph[cur].parent;
      }
      fn.conversion = path;
      return fn;
    }
    module.exports = function(fromModel) {
      const graph = deriveBFS(fromModel);
      const conversion = {};
      const models = Object.keys(graph);
      for (let len = models.length, i = 0; i < len; i++) {
        const toModel = models[i];
        const node = graph[toModel];
        if (node.parent === null) {
          continue;
        }
        conversion[toModel] = wrapConversion(toModel, graph);
      }
      return conversion;
    };
  }
});

// ../../../../../../projects/tockteam/node_modules/.pnpm/color-convert@2.0.1/node_modules/color-convert/index.js
var require_color_convert = __commonJS({
  "../../../../../../projects/tockteam/node_modules/.pnpm/color-convert@2.0.1/node_modules/color-convert/index.js"(exports2, module) {
    var conversions = require_conversions();
    var route = require_route();
    var convert = {};
    var models = Object.keys(conversions);
    function wrapRaw(fn) {
      const wrappedFn = function(...args) {
        const arg0 = args[0];
        if (arg0 === void 0 || arg0 === null) {
          return arg0;
        }
        if (arg0.length > 1) {
          args = arg0;
        }
        return fn(args);
      };
      if ("conversion" in fn) {
        wrappedFn.conversion = fn.conversion;
      }
      return wrappedFn;
    }
    function wrapRounded(fn) {
      const wrappedFn = function(...args) {
        const arg0 = args[0];
        if (arg0 === void 0 || arg0 === null) {
          return arg0;
        }
        if (arg0.length > 1) {
          args = arg0;
        }
        const result = fn(args);
        if (typeof result === "object") {
          for (let len = result.length, i = 0; i < len; i++) {
            result[i] = Math.round(result[i]);
          }
        }
        return result;
      };
      if ("conversion" in fn) {
        wrappedFn.conversion = fn.conversion;
      }
      return wrappedFn;
    }
    models.forEach((fromModel) => {
      convert[fromModel] = {};
      Object.defineProperty(convert[fromModel], "channels", { value: conversions[fromModel].channels });
      Object.defineProperty(convert[fromModel], "labels", { value: conversions[fromModel].labels });
      const routes = route(fromModel);
      const routeModels = Object.keys(routes);
      routeModels.forEach((toModel) => {
        const fn = routes[toModel];
        convert[fromModel][toModel] = wrapRounded(fn);
        convert[fromModel][toModel].raw = wrapRaw(fn);
      });
    });
    module.exports = convert;
  }
});

// ../../../../../../projects/tockteam/node_modules/.pnpm/color@4.2.3/node_modules/color/index.js
var require_color = __commonJS({
  "../../../../../../projects/tockteam/node_modules/.pnpm/color@4.2.3/node_modules/color/index.js"(exports2, module) {
    var colorString = require_color_string();
    var convert = require_color_convert();
    var skippedModels = [
      // To be honest, I don't really feel like keyword belongs in color convert, but eh.
      "keyword",
      // Gray conflicts with some method names, and has its own method defined.
      "gray",
      // Shouldn't really be in color-convert either...
      "hex"
    ];
    var hashedModelKeys = {};
    for (const model of Object.keys(convert)) {
      hashedModelKeys[[...convert[model].labels].sort().join("")] = model;
    }
    var limiters = {};
    function Color2(object, model) {
      if (!(this instanceof Color2)) {
        return new Color2(object, model);
      }
      if (model && model in skippedModels) {
        model = null;
      }
      if (model && !(model in convert)) {
        throw new Error("Unknown model: " + model);
      }
      let i;
      let channels;
      if (object == null) {
        this.model = "rgb";
        this.color = [0, 0, 0];
        this.valpha = 1;
      } else if (object instanceof Color2) {
        this.model = object.model;
        this.color = [...object.color];
        this.valpha = object.valpha;
      } else if (typeof object === "string") {
        const result = colorString.get(object);
        if (result === null) {
          throw new Error("Unable to parse color from string: " + object);
        }
        this.model = result.model;
        channels = convert[this.model].channels;
        this.color = result.value.slice(0, channels);
        this.valpha = typeof result.value[channels] === "number" ? result.value[channels] : 1;
      } else if (object.length > 0) {
        this.model = model || "rgb";
        channels = convert[this.model].channels;
        const newArray = Array.prototype.slice.call(object, 0, channels);
        this.color = zeroArray(newArray, channels);
        this.valpha = typeof object[channels] === "number" ? object[channels] : 1;
      } else if (typeof object === "number") {
        this.model = "rgb";
        this.color = [
          object >> 16 & 255,
          object >> 8 & 255,
          object & 255
        ];
        this.valpha = 1;
      } else {
        this.valpha = 1;
        const keys = Object.keys(object);
        if ("alpha" in object) {
          keys.splice(keys.indexOf("alpha"), 1);
          this.valpha = typeof object.alpha === "number" ? object.alpha : 0;
        }
        const hashedKeys = keys.sort().join("");
        if (!(hashedKeys in hashedModelKeys)) {
          throw new Error("Unable to parse color from object: " + JSON.stringify(object));
        }
        this.model = hashedModelKeys[hashedKeys];
        const { labels } = convert[this.model];
        const color2 = [];
        for (i = 0; i < labels.length; i++) {
          color2.push(object[labels[i]]);
        }
        this.color = zeroArray(color2);
      }
      if (limiters[this.model]) {
        channels = convert[this.model].channels;
        for (i = 0; i < channels; i++) {
          const limit = limiters[this.model][i];
          if (limit) {
            this.color[i] = limit(this.color[i]);
          }
        }
      }
      this.valpha = Math.max(0, Math.min(1, this.valpha));
      if (Object.freeze) {
        Object.freeze(this);
      }
    }
    Color2.prototype = {
      toString() {
        return this.string();
      },
      toJSON() {
        return this[this.model]();
      },
      string(places) {
        let self = this.model in colorString.to ? this : this.rgb();
        self = self.round(typeof places === "number" ? places : 1);
        const args = self.valpha === 1 ? self.color : [...self.color, this.valpha];
        return colorString.to[self.model](args);
      },
      percentString(places) {
        const self = this.rgb().round(typeof places === "number" ? places : 1);
        const args = self.valpha === 1 ? self.color : [...self.color, this.valpha];
        return colorString.to.rgb.percent(args);
      },
      array() {
        return this.valpha === 1 ? [...this.color] : [...this.color, this.valpha];
      },
      object() {
        const result = {};
        const { channels } = convert[this.model];
        const { labels } = convert[this.model];
        for (let i = 0; i < channels; i++) {
          result[labels[i]] = this.color[i];
        }
        if (this.valpha !== 1) {
          result.alpha = this.valpha;
        }
        return result;
      },
      unitArray() {
        const rgb = this.rgb().color;
        rgb[0] /= 255;
        rgb[1] /= 255;
        rgb[2] /= 255;
        if (this.valpha !== 1) {
          rgb.push(this.valpha);
        }
        return rgb;
      },
      unitObject() {
        const rgb = this.rgb().object();
        rgb.r /= 255;
        rgb.g /= 255;
        rgb.b /= 255;
        if (this.valpha !== 1) {
          rgb.alpha = this.valpha;
        }
        return rgb;
      },
      round(places) {
        places = Math.max(places || 0, 0);
        return new Color2([...this.color.map(roundToPlace(places)), this.valpha], this.model);
      },
      alpha(value) {
        if (value !== void 0) {
          return new Color2([...this.color, Math.max(0, Math.min(1, value))], this.model);
        }
        return this.valpha;
      },
      // Rgb
      red: getset("rgb", 0, maxfn(255)),
      green: getset("rgb", 1, maxfn(255)),
      blue: getset("rgb", 2, maxfn(255)),
      hue: getset(["hsl", "hsv", "hsl", "hwb", "hcg"], 0, (value) => (value % 360 + 360) % 360),
      saturationl: getset("hsl", 1, maxfn(100)),
      lightness: getset("hsl", 2, maxfn(100)),
      saturationv: getset("hsv", 1, maxfn(100)),
      value: getset("hsv", 2, maxfn(100)),
      chroma: getset("hcg", 1, maxfn(100)),
      gray: getset("hcg", 2, maxfn(100)),
      white: getset("hwb", 1, maxfn(100)),
      wblack: getset("hwb", 2, maxfn(100)),
      cyan: getset("cmyk", 0, maxfn(100)),
      magenta: getset("cmyk", 1, maxfn(100)),
      yellow: getset("cmyk", 2, maxfn(100)),
      black: getset("cmyk", 3, maxfn(100)),
      x: getset("xyz", 0, maxfn(95.047)),
      y: getset("xyz", 1, maxfn(100)),
      z: getset("xyz", 2, maxfn(108.833)),
      l: getset("lab", 0, maxfn(100)),
      a: getset("lab", 1),
      b: getset("lab", 2),
      keyword(value) {
        if (value !== void 0) {
          return new Color2(value);
        }
        return convert[this.model].keyword(this.color);
      },
      hex(value) {
        if (value !== void 0) {
          return new Color2(value);
        }
        return colorString.to.hex(this.rgb().round().color);
      },
      hexa(value) {
        if (value !== void 0) {
          return new Color2(value);
        }
        const rgbArray = this.rgb().round().color;
        let alphaHex = Math.round(this.valpha * 255).toString(16).toUpperCase();
        if (alphaHex.length === 1) {
          alphaHex = "0" + alphaHex;
        }
        return colorString.to.hex(rgbArray) + alphaHex;
      },
      rgbNumber() {
        const rgb = this.rgb().color;
        return (rgb[0] & 255) << 16 | (rgb[1] & 255) << 8 | rgb[2] & 255;
      },
      luminosity() {
        const rgb = this.rgb().color;
        const lum = [];
        for (const [i, element] of rgb.entries()) {
          const chan = element / 255;
          lum[i] = chan <= 0.04045 ? chan / 12.92 : ((chan + 0.055) / 1.055) ** 2.4;
        }
        return 0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2];
      },
      contrast(color2) {
        const lum1 = this.luminosity();
        const lum2 = color2.luminosity();
        if (lum1 > lum2) {
          return (lum1 + 0.05) / (lum2 + 0.05);
        }
        return (lum2 + 0.05) / (lum1 + 0.05);
      },
      level(color2) {
        const contrastRatio = this.contrast(color2);
        if (contrastRatio >= 7) {
          return "AAA";
        }
        return contrastRatio >= 4.5 ? "AA" : "";
      },
      isDark() {
        const rgb = this.rgb().color;
        const yiq = (rgb[0] * 2126 + rgb[1] * 7152 + rgb[2] * 722) / 1e4;
        return yiq < 128;
      },
      isLight() {
        return !this.isDark();
      },
      negate() {
        const rgb = this.rgb();
        for (let i = 0; i < 3; i++) {
          rgb.color[i] = 255 - rgb.color[i];
        }
        return rgb;
      },
      lighten(ratio) {
        const hsl2 = this.hsl();
        hsl2.color[2] += hsl2.color[2] * ratio;
        return hsl2;
      },
      darken(ratio) {
        const hsl2 = this.hsl();
        hsl2.color[2] -= hsl2.color[2] * ratio;
        return hsl2;
      },
      saturate(ratio) {
        const hsl2 = this.hsl();
        hsl2.color[1] += hsl2.color[1] * ratio;
        return hsl2;
      },
      desaturate(ratio) {
        const hsl2 = this.hsl();
        hsl2.color[1] -= hsl2.color[1] * ratio;
        return hsl2;
      },
      whiten(ratio) {
        const hwb = this.hwb();
        hwb.color[1] += hwb.color[1] * ratio;
        return hwb;
      },
      blacken(ratio) {
        const hwb = this.hwb();
        hwb.color[2] += hwb.color[2] * ratio;
        return hwb;
      },
      grayscale() {
        const rgb = this.rgb().color;
        const value = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11;
        return Color2.rgb(value, value, value);
      },
      fade(ratio) {
        return this.alpha(this.valpha - this.valpha * ratio);
      },
      opaquer(ratio) {
        return this.alpha(this.valpha + this.valpha * ratio);
      },
      rotate(degrees) {
        const hsl2 = this.hsl();
        let hue2 = hsl2.color[0];
        hue2 = (hue2 + degrees) % 360;
        hue2 = hue2 < 0 ? 360 + hue2 : hue2;
        hsl2.color[0] = hue2;
        return hsl2;
      },
      mix(mixinColor, weight) {
        if (!mixinColor || !mixinColor.rgb) {
          throw new Error('Argument to "mix" was not a Color instance, but rather an instance of ' + typeof mixinColor);
        }
        const color1 = mixinColor.rgb();
        const color2 = this.rgb();
        const p = weight === void 0 ? 0.5 : weight;
        const w = 2 * p - 1;
        const a = color1.alpha() - color2.alpha();
        const w1 = ((w * a === -1 ? w : (w + a) / (1 + w * a)) + 1) / 2;
        const w2 = 1 - w1;
        return Color2.rgb(
          w1 * color1.red() + w2 * color2.red(),
          w1 * color1.green() + w2 * color2.green(),
          w1 * color1.blue() + w2 * color2.blue(),
          color1.alpha() * p + color2.alpha() * (1 - p)
        );
      }
    };
    for (const model of Object.keys(convert)) {
      if (skippedModels.includes(model)) {
        continue;
      }
      const { channels } = convert[model];
      Color2.prototype[model] = function(...args) {
        if (this.model === model) {
          return new Color2(this);
        }
        if (args.length > 0) {
          return new Color2(args, model);
        }
        return new Color2([...assertArray(convert[this.model][model].raw(this.color)), this.valpha], model);
      };
      Color2[model] = function(...args) {
        let color2 = args[0];
        if (typeof color2 === "number") {
          color2 = zeroArray(args, channels);
        }
        return new Color2(color2, model);
      };
    }
    function roundTo(number3, places) {
      return Number(number3.toFixed(places));
    }
    function roundToPlace(places) {
      return function(number3) {
        return roundTo(number3, places);
      };
    }
    function getset(model, channel2, modifier) {
      model = Array.isArray(model) ? model : [model];
      for (const m of model) {
        (limiters[m] || (limiters[m] = []))[channel2] = modifier;
      }
      model = model[0];
      return function(value) {
        let result;
        if (value !== void 0) {
          if (modifier) {
            value = modifier(value);
          }
          result = this[model]();
          result.color[channel2] = value;
          return result;
        }
        result = this[model]().color[channel2];
        if (modifier) {
          result = modifier(result);
        }
        return result;
      };
    }
    function maxfn(max) {
      return function(v) {
        return Math.max(0, Math.min(max, v));
      };
    }
    function assertArray(value) {
      return Array.isArray(value) ? value : [value];
    }
    function zeroArray(array, length) {
      for (let i = 0; i < length; i++) {
        if (typeof array[i] !== "number") {
          array[i] = 0;
        }
      }
      return array;
    }
    module.exports = Color2;
  }
});

// entry.mjs
import assert from "node:assert/strict";
import { createHash as createHash2 } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { setImmediate as turn, setTimeout as settle } from "node:timers/promises";

// ../saved-menu-fixed-live-window-01.mjs
async function observeSavedMenuLiveWindow({
  publishedAt,
  now,
  nextTurn,
  delay,
  sampleCpu,
  ensureCurrent,
  durationMs = 500,
  stepMs = 8
}) {
  if (!Number.isFinite(publishedAt)) throw new TypeError("Publication time must be finite");
  if (![now, nextTurn, delay, sampleCpu, ensureCurrent].every((port) => typeof port === "function")) {
    throw new TypeError("Explicit live-window sampler ports are required");
  }
  if (!Number.isFinite(durationMs) || durationMs <= 0) throw new TypeError("Window duration must be finite and positive");
  if (!Number.isFinite(stepMs) || stepMs < 1) throw new TypeError("Window step must be finite and at least 1 ms");
  const deadline = publishedAt + durationMs;
  if (!Number.isFinite(deadline)) throw new TypeError("Window deadline must be finite");
  const callbackLimit = Math.min(4096, Math.max(2, Math.ceil(durationMs) + 2));
  let callbackCount = 0;
  const assertCurrent = () => {
    const current = ensureCurrent();
    if (current !== void 0 && current !== true) throw new Error("Saved-menu live-window owner is no longer current");
  };
  const cpuSample = () => {
    const sample = sampleCpu();
    if (!sample || typeof sample !== "object" || Array.isArray(sample) || !Number.isSafeInteger(sample.user) || sample.user < 0 || !Number.isSafeInteger(sample.system) || sample.system < 0) {
      throw new TypeError("CPU sample must contain nonnegative safe-integer user and system microseconds");
    }
    return { user: sample.user, system: sample.system };
  };
  const cpuDeltaMs = (before, after) => {
    const user = after.user - before.user, system = after.system - before.system;
    if (!Number.isSafeInteger(user) || !Number.isSafeInteger(system) || user < 0 || system < 0 || !Number.isSafeInteger(user + system)) throw new Error("CPU counters moved backward or exceeded their safe range");
    return (user + system) / 1e3;
  };
  const clockSample = (previous) => {
    const value = now();
    if (!Number.isFinite(value)) throw new TypeError("Sampler clock must return a finite value");
    if (value < previous) throw new Error("Sampler clock moved backward");
    const relative = value - publishedAt;
    if (!Number.isFinite(relative) || relative < 0) throw new Error("Sampler clock moved backward before publication");
    return { value, relative };
  };
  const gapBetween = (startMs, endMs) => ({ startMs, endMs, durationMs: endMs - startMs });
  const keepLongest = (previous, next) => previous === null || next.durationMs > previous.durationMs ? next : previous;
  assertCurrent();
  const startClock = clockSample(publishedAt);
  const startCpu = cpuSample();
  let lastClock = startClock.value, lastRelative = startClock.relative, lastCpu = startCpu;
  let maxPostPublicationGap = gapBetween(0, startClock.relative);
  if (callbackCount >= callbackLimit) throw new Error("Live-window callback cap was exceeded");
  await nextTurn();
  callbackCount++;
  assertCurrent();
  const firstClock = clockSample(lastClock);
  const firstCpu = cpuSample();
  const firstTickCpuMs = cpuDeltaMs(lastCpu, firstCpu);
  const firstGap = gapBetween(0, firstClock.relative);
  maxPostPublicationGap = keepLongest(maxPostPublicationGap, firstGap);
  let maxLaterGap = null;
  let windowElapsedMs = firstClock.relative;
  let windowCpuMs = cpuDeltaMs(startCpu, firstCpu);
  lastClock = firstClock.value;
  lastRelative = firstClock.relative;
  lastCpu = firstCpu;
  while (lastClock < deadline) {
    if (callbackCount >= callbackLimit) throw new Error("Live-window callback cap was exceeded");
    const remainingMs = deadline - lastClock;
    const requestedDelayMs = Math.min(stepMs, Math.max(1, remainingMs));
    await delay(requestedDelayMs);
    callbackCount++;
    assertCurrent();
    const nextClock = clockSample(lastClock);
    const nextCpu = cpuSample();
    cpuDeltaMs(lastCpu, nextCpu);
    const gap = gapBetween(lastRelative, nextClock.relative);
    maxPostPublicationGap = keepLongest(maxPostPublicationGap, gap);
    maxLaterGap = keepLongest(maxLaterGap, gap);
    windowElapsedMs = nextClock.relative;
    windowCpuMs = cpuDeltaMs(startCpu, nextCpu);
    lastClock = nextClock.value;
    lastRelative = nextClock.relative;
    lastCpu = nextCpu;
  }
  return {
    durationMs,
    stepMs,
    firstTickMs: firstClock.relative,
    firstTickCpuMs,
    windowElapsedMs,
    windowCpuMs,
    callbackCount,
    maxPostPublicationGap,
    maxLaterGap
  };
}

// ../../../../../../projects/tockteam/src/user-raycast-desktop-menu.ts
import { randomUUID } from "node:crypto";

// ../../../../../../projects/tockteam/src/user-raycast-files.ts
var userRaycastFileOptionKeys = Object.freeze(["canChooseFiles", "canChooseDirectories", "showHiddenFiles", "allowMultipleSelection"]);

// ../../../../../../projects/tockteam/src/user-raycast-grid-content.ts
var textBytes = (value) => new TextEncoder().encode(value).byteLength;
var builtins = Object.freeze({
  "raycast-blue": "blue",
  "raycast-green": "green",
  "raycast-magenta": "magenta",
  "raycast-orange": "orange",
  "raycast-purple": "purple",
  "raycast-red": "red",
  "raycast-yellow": "yellow",
  PrimaryText: "currentColor",
  SecondaryText: "var(--dsw-alias-label-secondary)",
  "raycast-primary-text": "currentColor",
  "raycast-secondary-text": "var(--dsw-alias-label-secondary)"
});
var trimColor = (value) => value.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/gu, "");
var number = String.raw`[-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?(?:%|deg|grad|rad|turn)?`;
var channel = `(?:${number}|none)`;
var separator = String.raw`[\t\n\f\r ,/]+`;
var functional = new RegExp(`^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\\(${channel}(?:${separator}${channel}){2,3}\\)$`, "i");
function isUserRaycastGridColor(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 256 && value.isWellFormed() && !value.includes("\0") && (value === "currentColor" || value === "var(--dsw-alias-label-secondary)" || /^#[\da-f]{3,4}$|^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value) || /^[a-z]{1,32}$/i.test(value) || functional.test(value));
}
var USER_RAYCAST_GRID_COLOR_FIELDS = Object.freeze(["contentColorLight", "contentColorDark", "contentColorAdjustContrast"]);
var USER_RAYCAST_IMAGE_BYTES = 64 * 1024;
var USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS = Object.freeze({
  contentLight: "contentRenderingLight",
  contentDark: "contentRenderingDark",
  contentFallbackLight: "contentFallbackRenderingLight",
  contentFallbackDark: "contentFallbackRenderingDark"
});
var USER_RAYCAST_GRID_IMAGE_STATE_FIELDS = Object.freeze({
  contentLight: "contentStateLight",
  contentDark: "contentStateDark",
  contentFallbackLight: "contentFallbackStateLight",
  contentFallbackDark: "contentFallbackStateDark"
});
var USER_RAYCAST_GRID_FILE_ICON_FIELDS = Object.freeze({
  contentLight: "contentFileIconLight",
  contentDark: "contentFileIconDark",
  contentFallbackLight: "contentFallbackFileIconLight",
  contentFallbackDark: "contentFallbackFileIconDark"
});
var USER_RAYCAST_GRID_IMAGE_SOURCE_PAIRS = Object.freeze([
  Object.freeze(["contentLight", "contentFallbackLight"]),
  Object.freeze(["contentDark", "contentFallbackDark"])
]);
var USER_RAYCAST_GRID_IMAGE_TINT_FIELDS = Object.freeze(["contentTintLight", "contentTintDark", "contentTintAdjustContrast"]);
var USER_RAYCAST_GRID_IMAGE_FIELDS = Object.freeze([
  ...Object.keys(USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS),
  ...Object.values(USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS),
  ...Object.values(USER_RAYCAST_GRID_IMAGE_STATE_FIELDS),
  ...USER_RAYCAST_GRID_IMAGE_TINT_FIELDS,
  "contentMask",
  "contentTooltip"
]);
var tintToken = (value) => typeof value === "string" && value.length <= 256 && value.isWellFormed() && !value.includes("\0") && trimColor(value) !== "var(--dsw-alias-label-secondary)" && (Object.hasOwn(builtins, trimColor(value)) || isUserRaycastGridColor(trimColor(value)));
var isUserRaycastImageTintProjection = (props) => !USER_RAYCAST_GRID_IMAGE_TINT_FIELDS.some((key) => Object.hasOwn(props, key)) || USER_RAYCAST_GRID_IMAGE_TINT_FIELDS.every((key) => Object.hasOwn(props, key)) && tintToken(props.contentTintLight) && tintToken(props.contentTintDark) && typeof props.contentTintAdjustContrast === "boolean";
var be32 = (bytes, offset) => bytes[offset] * 16777216 + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3];
var le16 = (bytes, offset) => bytes[offset] + (bytes[offset + 1] << 8);
var le24 = (bytes, offset) => le16(bytes, offset) + (bytes[offset + 2] << 16);
var ascii = (bytes, start, end) => String.fromCharCode(...bytes.subarray(start, end));
function userRaycastRasterMime(bytes) {
  if (bytes.length > USER_RAYCAST_IMAGE_BYTES) return;
  let mime, width = 0, height = 0;
  if (bytes.length >= 45 && ascii(bytes, 1, 4) === "PNG" && bytes[0] === 137 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10 && be32(bytes, 8) === 13 && ascii(bytes, 12, 16) === "IHDR" && be32(bytes, bytes.length - 12) === 0 && ascii(bytes, bytes.length - 8, bytes.length - 4) === "IEND") {
    mime = "image/png";
    width = be32(bytes, 16);
    height = be32(bytes, 20);
  } else if (bytes.length >= 14 && ["GIF87a", "GIF89a"].includes(ascii(bytes, 0, 6)) && bytes.at(-1) === 59) {
    mime = "image/gif";
    width = le16(bytes, 6);
    height = le16(bytes, 8);
  } else if (bytes.length >= 12 && bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217) {
    for (let index = 2; index + 8 < bytes.length; ) {
      if (bytes[index++] !== 255) break;
      while (bytes[index] === 255) index++;
      const marker = bytes[index++], size = le16(Uint8Array.of(bytes[index + 1], bytes[index]), 0);
      if (size < 2 || index + size > bytes.length) break;
      if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker) && size >= 8) {
        mime = "image/jpeg";
        height = bytes[index + 3] * 256 + bytes[index + 4];
        width = bytes[index + 5] * 256 + bytes[index + 6];
        break;
      }
      index += size;
    }
  } else if (bytes.length >= 30 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP" && le24(bytes, 4) + bytes[7] * 16777216 === bytes.length - 8) {
    const kind = ascii(bytes, 12, 16);
    if (kind === "VP8X") {
      width = le24(bytes, 24) + 1;
      height = le24(bytes, 27) + 1;
    } else if (kind === "VP8L" && bytes[20] === 47) {
      width = 1 + (bytes[21] + (bytes[22] << 8) & 16383);
      height = 1 + ((bytes[22] >> 6) + (bytes[23] << 2) + (bytes[24] << 10) & 16383);
    } else if (kind === "VP8 " && bytes[23] === 157 && bytes[24] === 1 && bytes[25] === 42) {
      width = le16(bytes, 26) & 16383;
      height = le16(bytes, 28) & 16383;
    }
    mime = "image/webp";
  }
  return width > 0 && height > 0 && width <= 4096 && height <= 4096 && width * height <= 8 * 1024 * 1024 ? mime : void 0;
}
function isUserRaycastRasterSource(value) {
  if (typeof value !== "string" || value.length > 4 * Math.ceil(USER_RAYCAST_IMAGE_BYTES / 3) + 32) return false;
  const match = /^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length % 4 !== 0) return false;
  try {
    const decoded = atob(match[2]);
    if (btoa(decoded) !== match[2]) return false;
    return userRaycastRasterMime(Uint8Array.from(decoded, (char) => char.charCodeAt(0))) === match[1];
  } catch {
    return false;
  }
}
function decodeUserRaycastSVG(source) {
  if (typeof source !== "string" || source.length > USER_RAYCAST_IMAGE_BYTES * 3 + 64) return;
  const match = /^data:image\/svg\+xml(?:(?:;charset=utf-8)|(?:;utf8))?(;base64)?,(.*)$/is.exec(source);
  if (!match) return;
  try {
    let svg;
    if (match[1]) {
      const encoded2 = match[2];
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded2) || encoded2.length % 4) return;
      const raw = atob(encoded2);
      if (btoa(raw) !== encoded2) return;
      svg = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(raw, (char) => char.charCodeAt(0)));
    } else svg = decodeURIComponent(match[2]);
    if (new TextEncoder().encode(svg).length > USER_RAYCAST_IMAGE_BYTES || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(svg)) return;
    const header = /<!DOCTYPE[\t\n\r ]+svg[\t\n\r ]+PUBLIC[\t\n\r ]+(["'])-\/\/W3C\/\/DTD SVG 1\.1\/\/EN\1[\t\n\r ]+(["'])http:\/\/www\.w3\.org\/Graphics\/SVG\/1\.1\/DTD\/svg11\.dtd\2[\t\n\r ]*>/.exec(svg);
    if (header && !svg.slice(0, header.index).replace(/<!--[\s\S]*?-->/g, "").replace(/^\s*<\?xml\b[^?]*\?>/, "").trim()) svg = svg.slice(0, header.index) + svg.slice(header.index + header[0].length);
    if (/<!DOCTYPE|<!ENTITY|<\s*(?:script|foreignObject|iframe)\b|\bon[a-z]+\s*=/i.test(svg)) return;
    return svg;
  } catch {
    return;
  }
}
var imageData = (value) => isUserRaycastRasterSource(value) || decodeUserRaycastSVG(value) !== void 0;
function isUserRaycastGridImageProjection(props) {
  const resource = (source, required) => {
    const state = USER_RAYCAST_GRID_IMAGE_STATE_FIELDS[source], hasSource = Object.hasOwn(props, source), hasState = Object.hasOwn(props, state);
    return hasSource && !hasState ? imageData(props[source]) : !hasSource && hasState ? props[state] === "loading" || props[state] === "unavailable" : !required && !hasSource && !hasState;
  };
  return resource("contentLight", true) && resource("contentDark", true) && !Object.values(USER_RAYCAST_GRID_FILE_ICON_FIELDS).some((key) => Object.hasOwn(props, key)) && !USER_RAYCAST_GRID_COLOR_FIELDS.some((key) => Object.hasOwn(props, key)) && (!Object.hasOwn(props, "contentMask") || props.contentMask === "circle" || props.contentMask === "roundedRectangle") && resource("contentFallbackLight", false) && resource("contentFallbackDark", false) && Object.entries(USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS).every(([source, mode]) => !Object.hasOwn(props, mode) || props[mode] === "template" && imageData(props[source])) && isUserRaycastImageTintProjection(props) && (!Object.hasOwn(props, "contentTooltip") || typeof props.contentTooltip === "string" && textBytes(props.contentTooltip) <= 512);
}

// ../../../../../../projects/tockteam/src/user-raycast-item-icon.ts
var fields = Object.freeze({
  contentLight: "iconLight",
  contentDark: "iconDark",
  contentFallbackLight: "iconFallbackLight",
  contentFallbackDark: "iconFallbackDark",
  contentRenderingLight: "iconRenderingLight",
  contentRenderingDark: "iconRenderingDark",
  contentFallbackRenderingLight: "iconFallbackRenderingLight",
  contentFallbackRenderingDark: "iconFallbackRenderingDark",
  contentStateLight: "iconStateLight",
  contentStateDark: "iconStateDark",
  contentFallbackStateLight: "iconFallbackStateLight",
  contentFallbackStateDark: "iconFallbackStateDark",
  contentTintLight: "iconTintLight",
  contentTintDark: "iconTintDark",
  contentTintAdjustContrast: "iconTintAdjustContrast",
  contentMask: "iconMask",
  contentTooltip: "iconTooltip"
});
var USER_RAYCAST_ITEM_ICON_FIELDS = Object.freeze(Object.values(fields));
var USER_RAYCAST_ITEM_FILE_ICON_FIELDS = Object.freeze(Object.fromEntries(
  Object.entries(USER_RAYCAST_GRID_FILE_ICON_FIELDS).map(([source, file]) => [fields[source], file.replace(/^content/, "icon")])
));
var publicFields = Object.freeze({ ...fields, ...Object.fromEntries(Object.entries(USER_RAYCAST_GRID_FILE_ICON_FIELDS).map(([source, file]) => [file, USER_RAYCAST_ITEM_FILE_ICON_FIELDS[fields[source]]])) });
var USER_RAYCAST_ITEM_ICON_RENDERING_FIELDS = Object.freeze(Object.fromEntries(
  Object.entries(USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS).map(([source, rendering]) => [fields[source], fields[rendering]])
));
var USER_RAYCAST_ITEM_ICON_STATE_FIELDS = Object.freeze(Object.fromEntries(
  Object.entries(USER_RAYCAST_GRID_IMAGE_STATE_FIELDS).map(([source, state]) => [fields[source], fields[state]])
));
var USER_RAYCAST_ITEM_ICON_SOURCE_PAIRS = Object.freeze(USER_RAYCAST_GRID_IMAGE_SOURCE_PAIRS.map(
  ([primary, fallback]) => Object.freeze([fields[primary], fields[fallback]])
));
var hasUserRaycastItemIcon = (props) => Object.values(publicFields).some((key) => Object.hasOwn(props, key));
var userRaycastItemIconContent = (props) => Object.fromEntries(
  Object.entries(publicFields).filter(([, target]) => Object.hasOwn(props, target)).map(([source, target]) => [source, props[target]])
);

// ../../../../../../projects/tockteam/src/user-raycast-menu.ts
var USER_RAYCAST_MENU_ACTION_LIMIT = 32;
function validMenuIcon(bytes) {
  return !!bytes && bytes.length >= 24 && bytes.length <= 1024 * 1024 && bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) && bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(16) <= 1024 && bytes.readUInt32BE(20) > 0 && bytes.readUInt32BE(20) <= 1024;
}
var menuProperties = {
  "raycast-menu-bar": ["title", "tooltip", "icon", "isLoading", ...USER_RAYCAST_ITEM_ICON_FIELDS],
  "raycast-menu-item": ["title", "subtitle", "tooltip", "icon", "shortcut", "isAlternate", "actionEventId", ...USER_RAYCAST_ITEM_ICON_FIELDS],
  "raycast-menu-section": ["title"],
  "raycast-menu-submenu": ["title", "tooltip", "icon", ...USER_RAYCAST_ITEM_ICON_FIELDS],
  "raycast-menu-separator": []
};
var menuRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value)) && Reflect.ownKeys(value).length <= 64 && Reflect.ownKeys(value).every((key) => {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return typeof key === "string" && descriptor.enumerable && Object.hasOwn(descriptor, "value");
});
var menuChildren = (value) => Array.isArray(value) && Object.getPrototypeOf(value) === Array.prototype && value.length <= 512 && Reflect.ownKeys(value).length === value.length + 1 && Array.from({ length: value.length }, (_, index) => Object.getOwnPropertyDescriptor(value, index)).every((descriptor) => descriptor?.enumerable && Object.hasOwn(descriptor, "value"));
function isUserRaycastMenuTree(value) {
  if (!menuRecord(value) || Object.keys(value).sort().join(",") !== "children,props,type" || value.type !== "root" || !menuRecord(value.props) || !menuChildren(value.children) || value.children.length > 1) return false;
  let count = 0, items = 0, bytes = 0, artworkBytes = 0;
  const handles = /* @__PURE__ */ new Set();
  const visit = (raw, depth, submenus) => {
    if (!menuRecord(raw) || Object.keys(raw).sort().join(",") !== "children,props,type" || typeof raw.type !== "string" || !Object.hasOwn(menuProperties, raw.type) || !menuRecord(raw.props) || !menuChildren(raw.children) || depth > 16 || ++count > 512 || raw.children.length > 512) return false;
    const { type, props, children } = raw;
    if (type === "raycast-menu-bar" && depth !== 0 || type === "raycast-menu-item" && (++items > 256 || children.length !== 0) || type === "raycast-menu-separator" && children.length !== 0 || type === "raycast-menu-submenu" && ++submenus > 8) return false;
    if ((type === "raycast-menu-item" || type === "raycast-menu-submenu") && typeof props.title !== "string") return false;
    if (hasUserRaycastItemIcon(props) && (props.icon != null && props.icon !== "" || !isUserRaycastGridImageProjection(userRaycastItemIconContent(props)))) return false;
    for (const [key, entry] of Object.entries(props)) {
      if (!menuProperties[type].includes(key)) return false;
      if (USER_RAYCAST_ITEM_ICON_FIELDS.includes(key)) {
        if (typeof entry === "string" && (artworkBytes += new TextEncoder().encode(entry).byteLength) > 256 * 1024) return false;
        continue;
      }
      if (entry === null) {
        if (key === "actionEventId") return false;
        continue;
      }
      if (key === "isLoading" || key === "isAlternate") {
        if (typeof entry !== "boolean") return false;
        continue;
      }
      const limit = key === "tooltip" ? 4096 : key === "shortcut" ? 2048 : key === "icon" ? 16384 : 512;
      if (typeof entry !== "string" || !entry.isWellFormed() || entry.includes("\0")) return false;
      const size = new TextEncoder().encode(entry).byteLength;
      if (size > limit || (bytes += size) > 65536) return false;
      if (key === "actionEventId") {
        if (!/^action-(?:0|[1-9]\d{0,15})$/.test(entry) || handles.has(entry)) return false;
        handles.add(entry);
      }
      if (key === "shortcut") {
        try {
          const shortcut = JSON.parse(entry);
          if (shortcut !== null && !menuRecord(shortcut)) return false;
        } catch {
          return false;
        }
      }
    }
    return children.every((child) => visit(child, depth + 1, submenus));
  };
  return value.children.length === 0 || visit(value.children[0], 0, 0) && value.children[0].type === "raycast-menu-bar";
}

// ../../../../../../projects/tockteam/src/user-raycast-shortcut.ts
var userRaycastShortcut = (raw, windows) => {
  if (typeof raw !== "string" || raw.length > 2048) return;
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    return;
  }
  const record = (entry) => entry !== null && typeof entry === "object" && !Array.isArray(entry);
  if (!record(value)) return;
  if (Object.hasOwn(value, "macOS") || Object.hasOwn(value, "Windows") || Object.hasOwn(value, "windows")) {
    if (Object.keys(value).some((key2) => !["macOS", "Windows", "windows"].includes(key2))) return;
    value = windows ? value.Windows ?? value.windows : value.macOS;
  }
  if (!record(value) || Object.keys(value).some((key2) => key2 !== "key" && key2 !== "modifiers") || typeof value.key !== "string" || !Array.isArray(value.modifiers) || value.modifiers.length < 1 || value.modifiers.length > 4) return;
  let modifiers = 0;
  for (const modifier of value.modifiers) {
    const flag = modifier === "cmd" || modifier === "windows" ? 1 : modifier === "ctrl" ? 2 : modifier === "opt" || modifier === "alt" ? 4 : modifier === "shift" ? 8 : 0;
    if (!flag || modifiers & flag) return;
    modifiers |= flag;
  }
  const keys = { return: "enter", enter: "enter", delete: "backspace", backspace: "backspace", deleteforward: "delete", tab: "tab", arrowup: "arrowup", arrowdown: "arrowdown", arrowleft: "arrowleft", arrowright: "arrowright", pageup: "pageup", pagedown: "pagedown", home: "home", end: "end", space: " ", escape: "escape" };
  const rawKey = value.key.toLowerCase(), key = Object.hasOwn(keys, rawKey) ? keys[rawKey] : rawKey.length === 1 && "abcdefghijklmnopqrstuvwxyz0123456789.,;=+-[]{}\xAB\xBB()/\\'`\xA7^@$".includes(rawKey) ? rawKey : void 0;
  if (key === void 0) return;
  const names = { enter: "Enter", backspace: "Backspace", delete: "Delete", tab: "Tab", arrowup: "ArrowUp", arrowdown: "ArrowDown", arrowleft: "ArrowLeft", arrowright: "ArrowRight", pageup: "PageUp", pagedown: "PageDown", home: "Home", end: "End", " ": "Space", escape: "Escape", "+": "Plus" };
  const name = names[key] ?? key.toUpperCase(), aria = [...modifiers & 1 ? ["Meta"] : [], ...modifiers & 2 ? ["Control"] : [], ...modifiers & 4 ? ["Alt"] : [], ...modifiers & 8 ? ["Shift"] : [], name].join("+");
  return { key, modifiers, aria, label: windows ? aria.replace("Meta", "Win").replace("Control", "Ctrl") : `${modifiers & 1 ? "\u2318" : ""}${modifiers & 2 ? "\u2303" : ""}${modifiers & 4 ? "\u2325" : ""}${modifiers & 8 ? "\u21E7" : ""}${name}` };
};

// ../../../../../../projects/tockteam/src/user-raycast-source-limits.ts
var USER_RAYCAST_SOURCE_LIMITS = Object.freeze({ files: 512, entries: 1024, bytes: 16 * 1024 * 1024, timeoutMs: 18e4 });

// ../../../../../../projects/tockteam/src/user-raycast-toast-contract.ts
var USER_RAYCAST_TOAST_BYTES = 64 * 1024;

// ../../../../../../projects/tockteam/src/user-raycast-hud-contract.ts
var PopToRootType = Object.freeze({ Default: "default", Immediate: "immediate", Suspended: "suspended" });

// ../../../../../../projects/tockteam/src/user-raycast-contract.ts
var USER_RAYCAST_PROJECTION_TEXT_BYTES = 256 * 1024;
var USER_RAYCAST_FRAME_BYTES = 1024 * 1024;
var USER_RAYCAST_IPC = Object.freeze({
  state: "user-raycast:state",
  choose: "user-raycast:choose",
  approve: "user-raycast:approve",
  select: "user-raycast:select",
  sourcePrepare: "user-raycast:source-prepare",
  sourceBuild: "user-raycast:source-build",
  mutate: "user-raycast:mutate",
  open: "user-raycast:open",
  event: "user-raycast:event",
  close: "user-raycast:close",
  view: "user-raycast:view"
});

// ../../../../../../projects/tockteam/src/user-raycast-launch.ts
var launchFailureMessages = Object.freeze({
  unavailable: "Command launching is unavailable.",
  "not-installed": "The target command is not installed.",
  "not-approved": "The target extension is not approved.",
  "not-permitted": "Launching this command from another extension was not approved.",
  disabled: "The target extension is disabled.",
  busy: "Command launching is busy. Try again.",
  "invalid-input": "The target command inputs are invalid.",
  changed: "The installed command changed. Review its inputs again.",
  cancelled: "Command launch was cancelled."
});
var UserRaycastCommandLaunchError = class extends Error {
  code;
  constructor(code) {
    super(launchFailureMessages[code]);
    this.code = code;
  }
};

// ../../../../../../projects/tockteam/src/user-raycast-menu-action-keys.ts
import { createHash } from "node:crypto";
function userRaycastMenuActionKeys(root) {
  if (!isUserRaycastMenuTree(root)) throw new Error("Invalid menu action tree");
  const actions = [], counts = /* @__PURE__ */ new Map();
  const key = (parts) => createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  const visit = (nodes, path) => {
    let primary;
    for (const node of nodes) {
      const { type, props } = node;
      if (type === "raycast-menu-section" || type === "raycast-menu-submenu") {
        visit(node.children, [...path, [type, String(props.title ?? "")]]);
        primary = void 0;
        continue;
      }
      if (type !== "raycast-menu-item") {
        primary = void 0;
        continue;
      }
      let shortcut = ["", 0];
      if (props.shortcut != null && props.shortcut !== "null") {
        const normalized = userRaycastShortcut(props.shortcut, false);
        if (!normalized) throw new Error("This menu shortcut is unsupported.");
        shortcut = [normalized.key, normalized.modifiers];
      }
      const alternate = props.isAlternate === true;
      const identity2 = key([path, String(props.title ?? ""), shortcut, alternate, alternate ? primary ?? null : null]);
      counts.set(identity2, (counts.get(identity2) ?? 0) + 1);
      actions.push({ eventId: String(props.actionEventId ?? ""), key: identity2, alternate, ...alternate && primary ? { primary } : {} });
      if (!alternate) primary = identity2;
    }
  };
  const menu = root.children[0];
  if (menu) visit(menu.children, []);
  return new Map(actions.filter((action) => action.eventId && counts.get(action.key) === 1 && (!action.alternate || action.primary !== void 0 && counts.get(action.primary) === 1)).map((action) => [action.eventId, action.key]));
}

// ../../../../../../projects/tockteam/src/user-raycast-image-constants.ts
var UserRaycastIcon = Object.freeze({
  AddPerson: "add-person-16",
  Airplane: "airplane-16",
  AirplaneFilled: "airplane-filled-16",
  AirplaneLanding: "airplane-landing-16",
  AirplaneTakeoff: "airplane-takeoff-16",
  Airpods: "airpods-16",
  Alarm: "alarm-16",
  AlarmRinging: "alarm-ringing-16",
  AlignCentre: "align-centre-16",
  AlignLeft: "align-left-16",
  AlignRight: "align-right-16",
  AmericanFootball: "american-football-16",
  Anchor: "anchor-16",
  AppWindow: "app-window-16",
  AppWindowGrid2x2: "app-window-grid-2x2-16",
  AppWindowGrid3x3: "app-window-grid-3x3-16",
  AppWindowList: "app-window-list-16",
  AppWindowSidebarLeft: "app-window-sidebar-left-16",
  AppWindowSidebarRight: "app-window-sidebar-right-16",
  ArrowClockwise: "arrow-clockwise-16",
  ArrowCounterClockwise: "arrow-counter-clockwise-16",
  ArrowDown: "arrow-down-16",
  ArrowDownCircle: "arrow-down-circle-16",
  ArrowDownCircleFilled: "arrow-down-circle-filled-16",
  ArrowLeft: "arrow-left-16",
  ArrowLeftCircle: "arrow-left-circle-16",
  ArrowLeftCircleFilled: "arrow-left-circle-filled-16",
  ArrowNe: "arrow-ne-16",
  ArrowRight: "arrow-right-16",
  ArrowRightCircle: "arrow-right-circle-16",
  ArrowRightCircleFilled: "arrow-right-circle-filled-16",
  ArrowUp: "arrow-up-16",
  ArrowUpCircle: "arrow-up-circle-16",
  ArrowUpCircleFilled: "arrow-up-circle-filled-16",
  ArrowsContract: "arrows-contract-16",
  ArrowsExpand: "arrows-expand-16",
  AtSymbol: "at-symbol-16",
  BandAid: "band-aid-16",
  BankNote: "bank-note-16",
  BarChart: "bar-chart-16",
  BarCode: "bar-code-16",
  BathTub: "bath-tub-16",
  Battery: "battery-16",
  BatteryCharging: "battery-charging-16",
  BatteryDisabled: "battery-disabled-16",
  Bell: "bell-16",
  BellDisabled: "bell-disabled-16",
  Bike: "bike-16",
  Binoculars: "binoculars-16",
  Bird: "bird-16",
  BlankDocument: "blank-document-16",
  Bluetooth: "bluetooth-16",
  Boat: "boat-16",
  Bold: "bold-16",
  Bolt: "bolt-16",
  BoltDisabled: "bolt-disabled-16",
  Book: "book-16",
  Bookmark: "bookmark-16",
  Box: "box-16",
  Brush: "brush-16",
  Bubble: "speech-bubble-16",
  Bug: "bug-16",
  Building: "building-16",
  BulletPoints: "bullet-points-16",
  BullsEye: "bulls-eye-16",
  BullsEyeMissed: "bulls-eye-missed-16",
  Buoy: "buoy-16",
  Calculator: "calculator-16",
  Calendar: "calendar-16",
  Camera: "camera-16",
  Car: "car-16",
  Cart: "cart-16",
  Cd: "cd-16",
  Center: "center-16",
  Check: "check-16",
  CheckCircle: "check-circle-16",
  CheckList: "check-list-16",
  CheckRosette: "check-rosette-16",
  Checkmark: "checkmark-16",
  ChessPiece: "chess-piece-16",
  ChevronDown: "chevron-down-16",
  ChevronDownSmall: "chevron-down-small-16",
  ChevronLeft: "chevron-left-16",
  ChevronLeftSmall: "chevron-left-small-16",
  ChevronRight: "chevron-right-16",
  ChevronRightSmall: "chevron-right-small-16",
  ChevronUp: "chevron-up-16",
  ChevronUpDown: "chevron-up-down-16",
  ChevronUpSmall: "chevron-up-small-16",
  Circle: "circle-16",
  CircleDisabled: "circle-disabled-16",
  CircleEllipsis: "circle-ellipsis-16",
  CircleFilled: "circle-filled-16",
  CircleProgress: "circle-progress-16",
  CircleProgress100: "circle-progress-100-16",
  CircleProgress25: "circle-progress-25-16",
  CircleProgress50: "circle-progress-50-16",
  CircleProgress75: "circle-progress-75-16",
  ClearFormatting: "clear-formatting-16",
  Clipboard: "copy-clipboard-16",
  Clock: "clock-16",
  Cloud: "cloud-16",
  CloudLightning: "cloud-lightning-16",
  CloudRain: "cloud-rain-16",
  CloudSnow: "cloud-snow-16",
  CloudSun: "cloud-sun-16",
  Code: "code-16",
  CodeBlock: "code-block-16",
  Cog: "cog-16",
  Coin: "coin-16",
  Coins: "coins-16",
  CommandSymbol: "command-symbol-16",
  Compass: "compass-16",
  ComputerChip: "computer-chip-16",
  Contrast: "contrast-16",
  CopyClipboard: "copy-clipboard-16",
  CreditCard: "credit-card-16",
  CricketBall: "cricket-ball-16",
  Crop: "crop-16",
  Crown: "crown-16",
  Crypto: "crypto-16",
  DeleteDocument: "delete-document-16",
  Desktop: "desktop-16",
  Devices: "devices-16",
  Dna: "dna-16",
  Document: "blank-document-16",
  Dot: "dot-16",
  Download: "download-16",
  Droplets: "droplets-16",
  Duplicate: "duplicate-16",
  EditShape: "edit-shape-16",
  Eject: "eject-16",
  Ellipsis: "ellipsis-16",
  EllipsisVertical: "ellipsis-vertical-16",
  Emoji: "emoji-16",
  EmojiSad: "emoji-sad-16",
  Envelope: "envelope-16",
  Eraser: "eraser-16",
  ExclamationMark: "important-01-16",
  Exclamationmark: "exclamationmark-16",
  Exclamationmark2: "exclamationmark-2-16",
  Exclamationmark3: "exclamationmark-3-16",
  Eye: "eye-16",
  EyeDisabled: "eye-disabled-16",
  EyeDropper: "eye-dropper-16",
  Female: "female-16",
  FilmStrip: "film-strip-16",
  Filter: "filter-16",
  Finder: "finder-16",
  Fingerprint: "fingerprint-16",
  Flag: "flag-16",
  Folder: "folder-16",
  Footprints: "footprints-16",
  Forward: "forward-16",
  ForwardFilled: "forward-filled-16",
  FountainTip: "fountain-tip-16",
  FullSignal: "full-signal-16",
  GameController: "game-controller-16",
  Gauge: "gauge-16",
  Gear: "cog-16",
  Geopin: "geopin-16",
  Germ: "germ-16",
  Gift: "gift-16",
  Glasses: "glasses-16",
  Globe: "globe-01-16",
  Goal: "goal-16",
  Hammer: "hammer-16",
  HardDrive: "hard-drive-16",
  Hashtag: "hashtag-16",
  Heading: "heading-16",
  Headphones: "headphones-16",
  Heart: "heart-16",
  HeartDisabled: "heart-disabled-16",
  Heartbeat: "heartbeat-16",
  Highlight: "highlight-16",
  Hourglass: "hourglass-16",
  House: "house-16",
  Humidity: "humidity-16",
  Image: "image-16",
  Important: "important-01-16",
  Info: "info-01-16",
  Italics: "italics-16",
  Key: "key-16",
  Keyboard: "keyboard-16",
  Layers: "layers-16",
  Leaderboard: "leaderboard-16",
  Leaf: "leaf-16",
  LevelMeter: "signal-2-16",
  LightBulb: "light-bulb-16",
  LightBulbOff: "light-bulb-off-16",
  LineChart: "line-chart-16",
  Link: "link-16",
  List: "app-window-list-16",
  Livestream: "livestream-01-16",
  LivestreamDisabled: "livestream-disabled-01-16",
  Lock: "lock-16",
  LockDisabled: "lock-disabled-16",
  LockUnlocked: "lock-unlocked-16",
  Logout: "logout-16",
  Lorry: "lorry-16",
  Lowercase: "lowercase-16",
  MagnifyingGlass: "magnifying-glass-16",
  Male: "male-16",
  Map: "map-16",
  Mask: "mask-16",
  Maximize: "maximize-16",
  MedicalSupport: "medical-support-16",
  Megaphone: "megaphone-16",
  MemoryChip: "computer-chip-16",
  MemoryStick: "memory-stick-16",
  Message: "speech-bubble-16",
  Microphone: "microphone-16",
  MicrophoneDisabled: "microphone-disabled-16",
  Minimize: "minimize-16",
  Minus: "minus-16",
  MinusCircle: "minus-circle-16",
  MinusCircleFilled: "minus-circle-filled-16",
  Mobile: "mobile-16",
  Monitor: "monitor-16",
  Moon: "moon-16",
  MoonDown: "moon-down-16",
  MoonUp: "moon-up-16",
  Moonrise: "moonrise-16",
  Mountain: "mountain-16",
  Mouse: "mouse-16",
  Move: "move-16",
  Mug: "mug-16",
  MugSteam: "mug-steam-16",
  Multiply: "multiply-16",
  Music: "music-16",
  Network: "network-16",
  NewDocument: "new-document-16",
  NewFolder: "new-folder-16",
  Number00: "number-00-16",
  Number01: "number-01-16",
  Number02: "number-02-16",
  Number03: "number-03-16",
  Number04: "number-04-16",
  Number05: "number-05-16",
  Number06: "number-06-16",
  Number07: "number-07-16",
  Number08: "number-08-16",
  Number09: "number-09-16",
  Number10: "number-10-16",
  Number11: "number-11-16",
  Number12: "number-12-16",
  Number13: "number-13-16",
  Number14: "number-14-16",
  Number15: "number-15-16",
  Number16: "number-16-16",
  Number17: "number-17-16",
  Number18: "number-18-16",
  Number19: "number-19-16",
  Number20: "number-20-16",
  Number21: "number-21-16",
  Number22: "number-22-16",
  Number23: "number-23-16",
  Number24: "number-24-16",
  Number25: "number-25-16",
  Number26: "number-26-16",
  Number27: "number-27-16",
  Number28: "number-28-16",
  Number29: "number-29-16",
  Number30: "number-30-16",
  Number31: "number-31-16",
  Number32: "number-32-16",
  Number33: "number-33-16",
  Number34: "number-34-16",
  Number35: "number-35-16",
  Number36: "number-36-16",
  Number37: "number-37-16",
  Number38: "number-38-16",
  Number39: "number-39-16",
  Number40: "number-40-16",
  Number41: "number-41-16",
  Number42: "number-42-16",
  Number43: "number-43-16",
  Number44: "number-44-16",
  Number45: "number-45-16",
  Number46: "number-46-16",
  Number47: "number-47-16",
  Number48: "number-48-16",
  Number49: "number-49-16",
  Number50: "number-50-16",
  Number51: "number-51-16",
  Number52: "number-52-16",
  Number53: "number-53-16",
  Number54: "number-54-16",
  Number55: "number-55-16",
  Number56: "number-56-16",
  Number57: "number-57-16",
  Number58: "number-58-16",
  Number59: "number-59-16",
  Number60: "number-60-16",
  Number61: "number-61-16",
  Number62: "number-62-16",
  Number63: "number-63-16",
  Number64: "number-64-16",
  Number65: "number-65-16",
  Number66: "number-66-16",
  Number67: "number-67-16",
  Number68: "number-68-16",
  Number69: "number-69-16",
  Number70: "number-70-16",
  Number71: "number-71-16",
  Number72: "number-72-16",
  Number73: "number-73-16",
  Number74: "number-74-16",
  Number75: "number-75-16",
  Number76: "number-76-16",
  Number77: "number-77-16",
  Number78: "number-78-16",
  Number79: "number-79-16",
  Number80: "number-80-16",
  Number81: "number-81-16",
  Number82: "number-82-16",
  Number83: "number-83-16",
  Number84: "number-84-16",
  Number85: "number-85-16",
  Number86: "number-86-16",
  Number87: "number-87-16",
  Number88: "number-88-16",
  Number89: "number-89-16",
  Number90: "number-90-16",
  Number91: "number-91-16",
  Number92: "number-92-16",
  Number93: "number-93-16",
  Number94: "number-94-16",
  Number95: "number-95-16",
  Number96: "number-96-16",
  Number97: "number-97-16",
  Number98: "number-98-16",
  Number99: "number-99-16",
  NumberList: "number-list-16",
  Paperclip: "paperclip-16",
  Paragraph: "paragraph-16",
  Patch: "patch-16",
  Pause: "pause-16",
  PauseFilled: "pause-filled-16",
  Pencil: "pencil-16",
  Person: "person-16",
  PersonCircle: "person-circle-16",
  PersonLines: "person-lines-16",
  Phone: "phone-16",
  PhoneRinging: "phone-ringing-16",
  PieChart: "pie-chart-16",
  Pill: "pill-16",
  Pin: "pin-16",
  PinDisabled: "pin-disabled-16",
  Play: "play-16",
  PlayFilled: "play-filled-16",
  Plug: "plug-16",
  Plus: "plus-16",
  PlusCircle: "plus-circle-16",
  PlusCircleFilled: "plus-circle-filled-16",
  PlusMinusDivideMultiply: "plus-minus-divide-multiply-16",
  PlusSquare: "plus-square-16",
  PlusTopRightSquare: "plus-top-right-square-16",
  Power: "power-16",
  Print: "print-16",
  QuestionMark: "question-mark-circle-16",
  QuestionMarkCircle: "question-mark-circle-16",
  QuotationMarks: "quotation-marks-16",
  QuoteBlock: "quote-block-16",
  Racket: "racket-16",
  Raindrop: "raindrop-16",
  RaycastLogoNeg: "raycast-logo-neg-16",
  RaycastLogoPos: "raycast-logo-pos-16",
  Receipt: "receipt-16",
  Redo: "redo-16",
  RemovePerson: "remove-person-16",
  Repeat: "repeat-16",
  Replace: "replace-16",
  ReplaceOne: "replace-one-16",
  Reply: "reply-16",
  Rewind: "rewind-16",
  RewindFilled: "rewind-filled-16",
  Rocket: "rocket-16",
  Rosette: "rosette-16",
  RotateAntiClockwise: "rotate-anti-clockwise-16",
  RotateClockwise: "rotate-clockwise-16",
  Rss: "rss-16",
  Ruler: "ruler-16",
  SaveDocument: "save-document-16",
  Shield: "shield-01-16",
  ShortParagraph: "short-paragraph-16",
  Shuffle: "shuffle-16",
  Sidebar: "app-window-sidebar-right-16",
  Signal0: "signal-0-16",
  Signal1: "signal-1-16",
  Signal2: "signal-2-16",
  Signal3: "signal-3-16",
  Snippets: "snippets-16",
  Snowflake: "snowflake-16",
  SoccerBall: "soccer-ball-16",
  Speaker: "speaker-16",
  SpeakerDown: "speaker-down-16",
  SpeakerHigh: "speaker-high-16",
  SpeakerLow: "speaker-low-16",
  SpeakerOff: "speaker-off-16",
  SpeakerOn: "speaker-on-16",
  SpeakerUp: "speaker-up-16",
  SpeechBubble: "speech-bubble-16",
  SpeechBubbleActive: "speech-bubble-active-16",
  SpeechBubbleImportant: "speech-bubble-important-16",
  SquareEllipsis: "square-ellipsis-16",
  StackedBars1: "stacked-bars-1-16",
  StackedBars2: "stacked-bars-2-16",
  StackedBars3: "stacked-bars-3-16",
  StackedBars4: "stacked-bars-4-16",
  Star: "star-16",
  StarCircle: "star-circle-16",
  StarDisabled: "star-disabled-16",
  Stars: "stars-16",
  Stop: "stop-16",
  StopFilled: "stop-filled-16",
  Stopwatch: "stopwatch-16",
  Store: "store-16",
  StrikeThrough: "strike-through-16",
  Sun: "sun-16",
  Sunrise: "sunrise-16",
  Swatch: "swatch-16",
  Switch: "switch-16",
  Syringe: "syringe-16",
  Tack: "tack-16",
  TackDisabled: "tack-disabled-16",
  Tag: "tag-16",
  Temperature: "temperature-16",
  TennisBall: "tennis-ball-16",
  Terminal: "terminal-16",
  Text: "text-16",
  TextCursor: "text-cursor-16",
  TextInput: "text-input-16",
  TextSelection: "text-selection-16",
  ThumbsDown: "thumbs-down-16",
  ThumbsDownFilled: "thumbs-down-filled-16",
  ThumbsUp: "thumbs-up-16",
  ThumbsUpFilled: "thumbs-up-filled-16",
  Ticket: "ticket-16",
  Torch: "torch-16",
  Train: "train-16",
  Trash: "trash-16",
  Tray: "tray-16",
  Tree: "tree-16",
  Trophy: "trophy-16",
  TwoPeople: "two-people-16",
  Umbrella: "umbrella-16",
  Underline: "underline-16",
  Undo: "undo-16",
  Upload: "upload-16",
  Uppercase: "uppercase-16",
  Video: "video-16",
  VideoDisabled: "video-disabled-16",
  Wallet: "wallet-16",
  Wand: "wand-16",
  Warning: "warning-16",
  Waveform: "waveform-16",
  Weights: "weights-16",
  Wifi: "wifi-16",
  WifiDisabled: "wifi-disabled-16",
  Wind: "wind-16",
  Window: "app-window-16",
  Windsock: "windsock-16",
  WrenchScrewdriver: "wrench-screwdriver-16",
  WristWatch: "wrist-watch-16",
  XMarkCircle: "x-mark-circle-16",
  XMarkCircleFilled: "x-mark-circle-filled-16",
  XMarkCircleHalfDash: "x-mark-circle-half-dash-16",
  XMarkTopRightSquare: "x-mark-top-right-square-16",
  Xmark: "xmark-16",
  TwoArrowsClockwise: "arrow-clockwise-16",
  EyeSlash: "eye-disabled-16",
  SpeakerArrowDown: "speaker-down-16",
  SpeakerArrowUp: "speaker-up-16",
  SpeakerSlash: "speaker-off-16",
  TextDocument: "blank-document-16",
  XmarkCircle: "x-mark-circle-16"
});
var UserRaycastColor = Object.freeze({
  Blue: "raycast-blue",
  Green: "raycast-green",
  Magenta: "raycast-magenta",
  Orange: "raycast-orange",
  Purple: "raycast-purple",
  Red: "raycast-red",
  Yellow: "raycast-yellow",
  PrimaryText: "raycast-primary-text",
  SecondaryText: "raycast-secondary-text"
});

// ../../../../../../projects/tockteam/src/user-raycast-menu-symbol.ts
var symbols = Object.freeze({
  Circle: "circle",
  Star: "star",
  Checkmark: "checkmark",
  XMark: "xmark",
  Plus: "plus",
  Minus: "minus",
  Ellipsis: "ellipsis",
  ArrowUp: "arrow.up",
  ArrowDown: "arrow.down",
  ArrowLeft: "arrow.left",
  ArrowRight: "arrow.right",
  CopyClipboard: "doc.on.clipboard",
  Clipboard: "clipboard",
  Eye: "eye",
  EyeDropper: "eyedropper",
  Gear: "gearshape",
  Clock: "clock",
  Bolt: "bolt",
  Warning: "exclamationmark.triangle",
  Document: "doc",
  Folder: "folder",
  Link: "link",
  Trash: "trash",
  Heart: "heart",
  Sun: "sun.max",
  Moon: "moon",
  House: "house",
  MagnifyingGlass: "magnifyingglass",
  ArrowClockwise: "arrow.clockwise"
});
var sdkSymbols = Object.freeze({
  ...Object.fromEntries(Object.entries(symbols).flatMap(([key, image]) => {
    const value = Object.getOwnPropertyDescriptor(UserRaycastIcon, key)?.value;
    return value ? [[value, image]] : [];
  })),
  [UserRaycastIcon.CopyClipboard]: "doc.on.clipboard",
  [UserRaycastIcon.Xmark]: "xmark"
});
function userRaycastMenuSymbol(value) {
  if (typeof value !== "string" || value === "") return;
  return Object.hasOwn(symbols, value) ? symbols[value] : Object.hasOwn(sdkSymbols, value) ? sdkSymbols[value] : void 0;
}

// ../../../../../../projects/tockteam/plugins/skins/src/skin-ids.ts
var SKIN_ID = Object.freeze({
  navy: "tockteam-skin-navy",
  jade: "tockteam-skin-jade",
  ember: "tockteam-skin-ember"
});
var SKIN_IDS = Object.freeze(Object.values(SKIN_ID));

// ../../../../../../projects/tockteam/plugins/skins/src/skins.ts
function tuiColors(tokens, merged) {
  const value = (key) => {
    const color2 = tokens[key];
    if (color2 === void 0 || !color2.startsWith("#")) {
      throw new Error(`skin token ${key} must be an opaque terminal color`);
    }
    return color2;
  };
  return Object.freeze({
    autoAccept: merged,
    bashBorder: value("--dsw-alias-brand-primary"),
    claude: value("--dsw-alias-brand-primary"),
    claudeShimmer: value("--dsw-alias-button-primary-hover"),
    claudeBlue_FOR_SYSTEM_SPINNER: value("--dsw-alias-brand-primary"),
    claudeBlueShimmer_FOR_SYSTEM_SPINNER: value("--dsw-alias-button-primary-hover"),
    permission: value("--dsw-alias-brand-primary"),
    permissionShimmer: value("--dsw-alias-button-primary-hover"),
    planMode: value("--dsw-alias-state-success-primary"),
    ide: value("--dsw-alias-brand-primary"),
    promptBorder: value("--dsw-alias-scrollbar-bg-l1"),
    promptBorderShimmer: value("--dsw-alias-brand-primary"),
    text: value("--dsw-alias-label-primary"),
    inverseText: value("--dsw-alias-brand-primary-invert"),
    inactive: value("--dsw-alias-label-tertiary"),
    inactiveShimmer: value("--dsw-alias-label-secondary"),
    subtle: value("--dsw-alias-label-tertiary"),
    suggestion: value("--dsw-alias-brand-primary"),
    remember: value("--dsw-alias-brand-text"),
    background: value("--dsw-alias-brand-primary"),
    success: value("--dsw-alias-state-success-primary"),
    error: value("--dsw-alias-state-error-primary"),
    warning: value("--dsw-alias-state-warn-primary"),
    merged,
    warningShimmer: value("--dsw-alias-state-warn-primary"),
    professionalBlue: value("--dsw-alias-brand-primary"),
    userMessageBackground: value("--dsw-specific-bubble"),
    userMessageBackgroundHover: value("--dsw-alias-bg-layer-3"),
    messageActionsBackground: value("--dsw-specific-menu"),
    selectionBg: value("--dsw-alias-scrollbar-bg-l1"),
    bashMessageBackgroundColor: value("--dsw-specific-input-major"),
    memoryBackgroundColor: value("--dsw-alias-bg-layer-2"),
    rate_limit_fill: value("--dsw-alias-brand-primary"),
    rate_limit_empty: value("--dsw-alias-bg-layer-3"),
    fastMode: value("--dsw-alias-state-warn-primary"),
    fastModeShimmer: value("--dsw-alias-button-primary-hover"),
    briefLabelYou: value("--dsw-alias-brand-text"),
    briefLabelClaude: value("--dsw-alias-brand-primary")
  });
}
var NAVY_TOKENS = {
  "--dsw-alias-bg-base": "#071923",
  "--dsw-alias-bg-layer-1": "#0b2230",
  "--dsw-alias-bg-layer-2": "#0f2a39",
  "--dsw-alias-bg-layer-3": "#143445",
  "--dsw-alias-bg-overlay": "#193e50",
  "--dsw-alias-bg-module-platform": "#0f2a39",
  "--dsw-alias-border-l1": "rgba(143, 214, 235, 0.08)",
  "--dsw-alias-border-l2": "rgba(143, 214, 235, 0.14)",
  "--dsw-alias-border-l3": "rgba(143, 214, 235, 0.22)",
  "--dsw-alias-brand-primary": "#49c8eb",
  "--dsw-alias-brand-primary-invert": "#06151d",
  "--dsw-alias-brand-text": "#bcecf8",
  "--dsw-alias-button-primary-fill": "#49c8eb",
  "--dsw-alias-button-primary-hover": "#6dd7f2",
  "--dsw-alias-interactive-bg-active": "rgba(109, 215, 242, 0.16)",
  "--dsw-alias-interactive-bg-hover": "rgba(109, 215, 242, 0.09)",
  "--dsw-alias-label-primary": "#e9f8fb",
  "--dsw-alias-label-secondary": "#b9dbe4",
  "--dsw-alias-label-tertiary": "#78a8b5",
  "--dsw-alias-markdown-code-block": "#06151e",
  "--dsw-alias-markdown-inline-code": "#123143",
  "--dsw-alias-scrollbar-bg-l1": "#214b5c",
  "--dsw-alias-scrollbar-hover-l1": "#49c8eb",
  "--dsw-alias-state-error-primary": "#ff7185",
  "--dsw-alias-state-success-primary": "#63d5ad",
  "--dsw-alias-state-warn-primary": "#f4c56a",
  "--dsw-specific-bubble": "#123143",
  "--dsw-specific-input-major": "#0a202c",
  "--dsw-specific-menu": "#103041",
  "--dsw-specific-sidebar-fill": "#0b2230",
  "--dsw-specific-sidebar-nav-item-active": "#123143",
  "--dsw-specific-sidebar-nav-item-hover": "#0d2938"
};
var NAVY_LIGHT_TOKENS = {
  "--dsw-alias-bg-base": "#eaf4f7",
  "--dsw-alias-bg-layer-1": "#f5fafb",
  "--dsw-alias-bg-layer-2": "#dcebf0",
  "--dsw-alias-bg-layer-3": "#cee4eb",
  "--dsw-alias-bg-overlay": "#ffffff",
  "--dsw-alias-bg-module-platform": "#dcebf0",
  "--dsw-alias-border-l1": "rgba(21, 80, 99, 0.12)",
  "--dsw-alias-border-l2": "rgba(21, 80, 99, 0.20)",
  "--dsw-alias-border-l3": "rgba(21, 80, 99, 0.32)",
  "--dsw-alias-brand-primary": "#17667d",
  "--dsw-alias-brand-primary-invert": "#ffffff",
  "--dsw-alias-brand-text": "#145a70",
  "--dsw-alias-button-primary-fill": "#17667d",
  "--dsw-alias-button-primary-hover": "#10536b",
  "--dsw-alias-interactive-bg-active": "rgba(23, 102, 125, 0.16)",
  "--dsw-alias-interactive-bg-hover": "rgba(23, 102, 125, 0.09)",
  "--dsw-alias-label-primary": "#17313a",
  "--dsw-alias-label-secondary": "#395c67",
  "--dsw-alias-label-tertiary": "#4c707b",
  "--dsw-alias-markdown-code-block": "#dcebf0",
  "--dsw-alias-markdown-inline-code": "#d3e6ed",
  "--dsw-alias-scrollbar-bg-l1": "#b5d4df",
  "--dsw-alias-scrollbar-hover-l1": "#17667d",
  "--dsw-alias-state-error-primary": "#b34154",
  "--dsw-alias-state-success-primary": "#22765b",
  "--dsw-alias-state-warn-primary": "#8e6115",
  "--dsw-specific-bubble": "#dcebf0",
  "--dsw-specific-input-major": "#fcfefe",
  "--dsw-specific-menu": "#f5fafb",
  "--dsw-specific-sidebar-fill": "#f5fafb",
  "--dsw-specific-sidebar-nav-item-active": "#d3e6ed",
  "--dsw-specific-sidebar-nav-item-hover": "#e2eff3"
};
var JADE_TOKENS = {
  "--dsw-alias-bg-base": "#071a16",
  "--dsw-alias-bg-layer-1": "#0b241e",
  "--dsw-alias-bg-layer-2": "#102e26",
  "--dsw-alias-bg-layer-3": "#15392f",
  "--dsw-alias-bg-overlay": "#1b493b",
  "--dsw-alias-bg-module-platform": "#102e26",
  "--dsw-alias-border-l1": "rgba(124, 236, 187, 0.08)",
  "--dsw-alias-border-l2": "rgba(124, 236, 187, 0.14)",
  "--dsw-alias-border-l3": "rgba(124, 236, 187, 0.22)",
  "--dsw-alias-brand-primary": "#52d6a0",
  "--dsw-alias-brand-primary-invert": "#071a16",
  "--dsw-alias-brand-text": "#bbf3d8",
  "--dsw-alias-button-primary-fill": "#52d6a0",
  "--dsw-alias-button-primary-hover": "#72e5b4",
  "--dsw-alias-interactive-bg-active": "rgba(114, 229, 180, 0.16)",
  "--dsw-alias-interactive-bg-hover": "rgba(114, 229, 180, 0.08)",
  "--dsw-alias-label-primary": "#e9fbf3",
  "--dsw-alias-label-secondary": "#b9ddce",
  "--dsw-alias-label-tertiary": "#78a795",
  "--dsw-alias-markdown-code-block": "#061510",
  "--dsw-alias-markdown-inline-code": "#14372d",
  "--dsw-alias-scrollbar-bg-l1": "#205240",
  "--dsw-alias-scrollbar-hover-l1": "#52d6a0",
  "--dsw-alias-state-error-primary": "#ff7185",
  "--dsw-alias-state-success-primary": "#52d6a0",
  "--dsw-alias-state-warn-primary": "#f3c966",
  "--dsw-specific-bubble": "#14372d",
  "--dsw-specific-input-major": "#0a211b",
  "--dsw-specific-menu": "#123329",
  "--dsw-specific-sidebar-fill": "#0b241e",
  "--dsw-specific-sidebar-nav-item-active": "#14372d",
  "--dsw-specific-sidebar-nav-item-hover": "#0e2b23"
};
var JADE_LIGHT_TOKENS = {
  "--dsw-alias-bg-base": "#eaf4eb",
  "--dsw-alias-bg-layer-1": "#f6faf5",
  "--dsw-alias-bg-layer-2": "#dbecde",
  "--dsw-alias-bg-layer-3": "#cce3d2",
  "--dsw-alias-bg-overlay": "#fcfffb",
  "--dsw-alias-bg-module-platform": "#dbecde",
  "--dsw-alias-border-l1": "rgba(28, 89, 57, 0.12)",
  "--dsw-alias-border-l2": "rgba(28, 89, 57, 0.20)",
  "--dsw-alias-border-l3": "rgba(28, 89, 57, 0.32)",
  "--dsw-alias-brand-primary": "#246c4a",
  "--dsw-alias-brand-primary-invert": "#ffffff",
  "--dsw-alias-brand-text": "#205d41",
  "--dsw-alias-button-primary-fill": "#246c4a",
  "--dsw-alias-button-primary-hover": "#1c573b",
  "--dsw-alias-interactive-bg-active": "rgba(36, 108, 74, 0.16)",
  "--dsw-alias-interactive-bg-hover": "rgba(36, 108, 74, 0.09)",
  "--dsw-alias-label-primary": "#1b3529",
  "--dsw-alias-label-secondary": "#395c48",
  "--dsw-alias-label-tertiary": "#4b7058",
  "--dsw-alias-markdown-code-block": "#dbecde",
  "--dsw-alias-markdown-inline-code": "#d0e6d5",
  "--dsw-alias-scrollbar-bg-l1": "#b5d7be",
  "--dsw-alias-scrollbar-hover-l1": "#246c4a",
  "--dsw-alias-state-error-primary": "#b34154",
  "--dsw-alias-state-success-primary": "#246c4a",
  "--dsw-alias-state-warn-primary": "#8a6019",
  "--dsw-specific-bubble": "#dbecde",
  "--dsw-specific-input-major": "#fcfffb",
  "--dsw-specific-menu": "#f6faf5",
  "--dsw-specific-sidebar-fill": "#f6faf5",
  "--dsw-specific-sidebar-nav-item-active": "#d0e6d5",
  "--dsw-specific-sidebar-nav-item-hover": "#e1efe3"
};
var EMBER_TOKENS = {
  "--dsw-alias-bg-base": "#16110d",
  "--dsw-alias-bg-layer-1": "#211a15",
  "--dsw-alias-bg-layer-2": "#241c14",
  "--dsw-alias-bg-layer-3": "#231b15",
  "--dsw-alias-bg-overlay": "#2b2119",
  "--dsw-alias-bg-module-platform": "#1b1712",
  "--dsw-alias-border-l1": "rgba(253, 186, 116, 0.10)",
  "--dsw-alias-border-l2": "rgba(253, 186, 116, 0.18)",
  "--dsw-alias-border-l3": "rgba(253, 186, 116, 0.26)",
  "--dsw-alias-brand-primary": "#f59e5b",
  "--dsw-alias-brand-primary-invert": "#1f0f06",
  "--dsw-alias-brand-text": "#f7c9a2",
  "--dsw-alias-button-primary-fill": "#f59e5b",
  "--dsw-alias-button-primary-hover": "#f8b06f",
  "--dsw-alias-interactive-bg-active": "rgba(245, 158, 91, 0.22)",
  "--dsw-alias-interactive-bg-hover": "rgba(245, 158, 91, 0.14)",
  "--dsw-alias-label-primary": "#fdf0e6",
  "--dsw-alias-label-secondary": "#d0a98a",
  "--dsw-alias-label-tertiary": "#a48266",
  "--dsw-alias-markdown-code-block": "#1b1712",
  "--dsw-alias-markdown-inline-code": "#30241a",
  "--dsw-alias-scrollbar-bg-l1": "#503a28",
  "--dsw-alias-scrollbar-hover-l1": "#f59e5b",
  "--dsw-alias-state-error-primary": "#ff7782",
  "--dsw-alias-state-success-primary": "#8bd0a1",
  "--dsw-alias-state-warn-primary": "#f6c574",
  "--dsw-specific-bubble": "#30261c",
  "--dsw-specific-input-major": "#2b2119",
  "--dsw-specific-menu": "#291f17",
  "--dsw-specific-sidebar-fill": "#211a15",
  "--dsw-specific-sidebar-nav-item-active": "#392819",
  "--dsw-specific-sidebar-nav-item-hover": "#2b2119"
};
var EMBER_LIGHT_TOKENS = {
  "--dsw-alias-bg-base": "#f8f2e9",
  "--dsw-alias-bg-layer-1": "#fffaf4",
  "--dsw-alias-bg-layer-2": "#efe3d2",
  "--dsw-alias-bg-layer-3": "#e7d4bf",
  "--dsw-alias-bg-overlay": "#fffdf8",
  "--dsw-alias-bg-module-platform": "#efe3d2",
  "--dsw-alias-border-l1": "rgba(116, 73, 35, 0.12)",
  "--dsw-alias-border-l2": "rgba(116, 73, 35, 0.20)",
  "--dsw-alias-border-l3": "rgba(116, 73, 35, 0.32)",
  "--dsw-alias-brand-primary": "#96511c",
  "--dsw-alias-brand-primary-invert": "#fffdf8",
  "--dsw-alias-brand-text": "#854219",
  "--dsw-alias-button-primary-fill": "#96511c",
  "--dsw-alias-button-primary-hover": "#7e4318",
  "--dsw-alias-interactive-bg-active": "rgba(150, 81, 28, 0.16)",
  "--dsw-alias-interactive-bg-hover": "rgba(150, 81, 28, 0.09)",
  "--dsw-alias-label-primary": "#3b2a1b",
  "--dsw-alias-label-secondary": "#614a33",
  "--dsw-alias-label-tertiary": "#70543a",
  "--dsw-alias-markdown-code-block": "#efe3d2",
  "--dsw-alias-markdown-inline-code": "#e7d4bf",
  "--dsw-alias-scrollbar-bg-l1": "#d5bda1",
  "--dsw-alias-scrollbar-hover-l1": "#96511c",
  "--dsw-alias-state-error-primary": "#ac3c42",
  "--dsw-alias-state-success-primary": "#30704e",
  "--dsw-alias-state-warn-primary": "#835515",
  "--dsw-specific-bubble": "#efe3d2",
  "--dsw-specific-input-major": "#fffdf8",
  "--dsw-specific-menu": "#fffaf4",
  "--dsw-specific-sidebar-fill": "#fffaf4",
  "--dsw-specific-sidebar-nav-item-active": "#ead5bb",
  "--dsw-specific-sidebar-nav-item-hover": "#f3e5d4"
};
function palette(tokens, merged, preview) {
  return Object.freeze({
    tokens,
    tui: tuiColors(tokens, merged),
    preview,
    accent: tokens["--dsw-alias-brand-primary"]
  });
}
var TOCKTEAM_SKINS = Object.freeze([
  Object.freeze({
    id: SKIN_ID.navy,
    displayName: "Navy",
    label: "skins.name.navy",
    palettes: Object.freeze({
      dark: palette(NAVY_TOKENS, "#b995f5", "linear-gradient(135deg, #071923 0%, #143445 64%, #49c8eb 145%)"),
      light: palette(NAVY_LIGHT_TOKENS, "#765fa4", "linear-gradient(135deg, #eaf4f7 0%, #cee4eb 64%, #17667d 160%)")
    })
  }),
  Object.freeze({
    id: SKIN_ID.jade,
    displayName: "Jade",
    label: "skins.name.jade",
    palettes: Object.freeze({
      dark: palette(JADE_TOKENS, "#a78bfa", "linear-gradient(145deg, #071a16 0 42%, #154435 43% 62%, #52d6a0 150%)"),
      light: palette(JADE_LIGHT_TOKENS, "#765fa4", "linear-gradient(145deg, #eaf4eb 0 42%, #cce3d2 43% 62%, #246c4a 160%)")
    })
  }),
  Object.freeze({
    id: SKIN_ID.ember,
    displayName: "Ember",
    label: "skins.name.ember",
    palettes: Object.freeze({
      dark: palette(EMBER_TOKENS, "#f3a866", "radial-gradient(circle at 78% 24%, #f59e5b 0%, transparent 38%), linear-gradient(145deg, #16110d 0%, #211a15 100%)"),
      light: palette(EMBER_LIGHT_TOKENS, "#9b6236", "radial-gradient(circle at 78% 24%, #e6b078 0%, transparent 38%), linear-gradient(145deg, #f8f2e9 0%, #e7d4bf 100%)")
    })
  })
]);
function tockTeamSkin(id) {
  return TOCKTEAM_SKINS.find((skin) => skin.id === id);
}

// ../../../../../../projects/tockteam/src/launcher-theme.ts
var ORIGINAL_THEME_TOKENS = Object.freeze({
  light: Object.freeze({
    "--dsw-alias-bg-layer-1": "#FFFFFF",
    "--dsw-alias-bg-layer-2": "rgb(0 0 0 / 0.04)",
    "--dsw-alias-bg-overlay": "#FFFFFF",
    "--dsw-alias-border-l1": "#D1D5DB",
    "--dsw-alias-border-l2": "#D1D5DB",
    "--dsw-alias-brand-primary": "#533AFD",
    "--dsw-alias-brand-text": "#533AFD",
    "--dsw-alias-interactive-bg-active": "rgb(39 39 42 / 0.09)",
    "--dsw-alias-interactive-bg-hover": "rgb(39 39 42 / 0.04)",
    "--dsw-alias-label-primary": "#27272A",
    "--dsw-alias-label-secondary": "#71717A",
    "--dsw-alias-state-error-primary": "oklch(0.58 0.22 27)"
  }),
  dark: Object.freeze({
    "--dsw-alias-bg-layer-1": "#1B1B1B",
    "--dsw-alias-bg-layer-2": "#0E0E0E",
    "--dsw-alias-bg-overlay": "#1B1B1B",
    "--dsw-alias-border-l1": "#3A3A3A",
    "--dsw-alias-border-l2": "#3A3A3A",
    "--dsw-alias-brand-primary": "#533AFD",
    "--dsw-alias-brand-text": "#E0E0E0",
    "--dsw-alias-interactive-bg-active": "rgb(224 224 224 / 0.09)",
    "--dsw-alias-interactive-bg-hover": "rgb(224 224 224 / 0.04)",
    "--dsw-alias-label-primary": "#E0E0E0",
    "--dsw-alias-label-secondary": "#AAAAAA",
    "--dsw-alias-state-error-primary": "oklch(0.704 0.191 22.216)"
  })
});
function launcherOriginalThemeTokens(mode) {
  return ORIGINAL_THEME_TOKENS[mode];
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function parseMode(value) {
  if (value !== "light" && value !== "dark") throw new Error("Invalid launcher theme mode");
  return value;
}
function parseSkinId(value) {
  if (value === null) return null;
  if (typeof value !== "string" || tockTeamSkin(value) === void 0) {
    throw new Error("Invalid launcher theme skin");
  }
  return value;
}
function parseLauncherThemeProjection(value) {
  if (!isRecord(value) || Object.keys(value).length !== 3 || !Object.prototype.hasOwnProperty.call(value, "mode") || !Object.prototype.hasOwnProperty.call(value, "skinId") || !Object.prototype.hasOwnProperty.call(value, "revision")) {
    throw new Error("Invalid launcher theme projection");
  }
  if (!Number.isSafeInteger(value.revision) || value.revision < 0) {
    throw new Error("Invalid launcher theme revision");
  }
  const mode = parseMode(value.mode);
  const skinId = parseSkinId(value.skinId);
  return Object.freeze({ mode, skinId, revision: value.revision });
}

// ../../../../../../projects/tockteam/src/user-raycast-image-color.ts
var import_color = __toESM(require_color(), 1);

// ../../../../../../projects/tockteam/src/user-raycast-css-color.ts
var invalid = () => {
  throw Error("Invalid image tint color");
};
var clamp = (value, max = 1) => Math.max(0, Math.min(max, value));
var numeric = /^([-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?)(%|deg|grad|rad|turn)?$/u;
var trimUserRaycastCSSWhitespace = (value) => value.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/gu, "");
var component = (token, percent) => {
  if (token === "none") return 0;
  const match = numeric.exec(token);
  if (!match || match[2] && match[2] !== "%") return invalid();
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return invalid();
  return match[2] ? value / 100 * percent : value;
};
var hue = (token) => {
  if (token === "none") return 0;
  const match = numeric.exec(token), value = Number(match?.[1]);
  if (!match || match[2] === "%" || !Number.isFinite(value)) return invalid();
  const unit = match[2], period = unit === "turn" ? 1 : unit === "grad" ? 400 : unit === "rad" ? 2 * Math.PI : 360;
  return (value % period / period * 360 + 360) % 360;
};
var hsl = (angle, saturation, lightness) => {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation, sector = angle / 60;
  const middle = chroma * (1 - Math.abs(sector % 2 - 1)), base = lightness - chroma / 2;
  const channels = sector < 1 ? [chroma, middle, 0] : sector < 2 ? [middle, chroma, 0] : sector < 3 ? [0, chroma, middle] : sector < 4 ? [0, middle, chroma] : sector < 5 ? [middle, 0, chroma] : [chroma, 0, middle];
  return channels.map((value) => value + base);
};
var encoded = (value) => value <= 31308e-7 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
var cie = (lightness, a, b) => {
  const f = (lightness + 16) / 116;
  const inverse = (v) => v ** 3 > 216 / 24389 ? v ** 3 : (116 * v - 16) / (24389 / 27);
  const x50 = inverse(f + a / 500) * 0.9642956764295677, y50 = inverse(f), z50 = inverse(f - b / 200) * 0.8251046025104601;
  const x = 0.955473421488075 * x50 - 0.02309845494876471 * y50 + 0.06325924320057072 * z50;
  const y = -0.0283697093338637 * x50 + 1.0099953980813041 * y50 + 0.021041441191917323 * z50;
  const z = 0.012314014864481998 * x50 - 0.020507649298898964 * y50 + 1.330365926242124 * z50;
  return [
    3.2409699419045226 * x - 1.537383177570094 * y - 0.4986107602930034 * z,
    -0.9692436362808796 * x + 1.8759675015077202 * y + 0.04155505740717559 * z,
    0.05563007969699366 * x - 0.20397695888897652 * y + 1.0569715142428786 * z
  ].map(encoded);
};
var oklab = (lightness, a, b) => {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ].map(encoded);
};
function parseUserRaycastCSSFunction(input) {
  const match = /^(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\(([\s\S]*)\)$/u.exec(input);
  if (!match) return;
  const family = match[1], body = trimUserRaycastCSSWhitespace(match[2]), legacy = body.includes(",");
  let tokens, alphaToken;
  if (legacy) {
    if (!["rgb", "rgba", "hsl", "hsla"].includes(family) || body.includes("/") || body.includes("none")) return invalid();
    tokens = body.split(",").map(trimUserRaycastCSSWhitespace);
    if (tokens.length === 4) alphaToken = tokens.pop();
  } else {
    const parts = body.split("/");
    if (parts.length > 2) return invalid();
    tokens = trimUserRaycastCSSWhitespace(parts[0]).split(/[\t\n\f\r ]+/u);
    if (parts.length === 2) alphaToken = trimUserRaycastCSSWhitespace(parts[1]);
  }
  if (tokens.length !== 3 || tokens.some((value) => !value)) return invalid();
  const alpha = alphaToken === void 0 ? 1 : clamp(component(alphaToken, 1));
  let rgb;
  if (family === "rgb" || family === "rgba") {
    if (legacy && tokens.some((value) => value.endsWith("%") !== tokens[0].endsWith("%"))) return invalid();
    rgb = tokens.map((value) => clamp(component(value, 255), 255) / 255);
  } else if (family === "hsl" || family === "hsla" || family === "hwb") {
    if (legacy && (!tokens[1].endsWith("%") || !tokens[2].endsWith("%"))) return invalid();
    const angle = hue(tokens[0]), first = component(tokens[1], 100) / 100, second = component(tokens[2], 100) / 100;
    if (family === "hwb") {
      const total = first + second;
      rgb = total >= 1 ? [first / total, first / total, first / total] : hsl(angle, 1, 0.5).map((value) => value * (1 - total) + first);
    } else rgb = hsl(angle, Math.max(0, first), second);
  } else {
    const ok = family.startsWith("ok"), polar = family.endsWith("lch");
    const lightness = clamp(component(tokens[0], ok ? 1 : 100), ok ? 1 : 100);
    const second = component(tokens[1], ok ? 0.4 : polar ? 150 : 125);
    const third = polar ? hue(tokens[2]) / 180 * Math.PI : component(tokens[2], ok ? 0.4 : 125);
    const a = polar ? Math.max(0, second) * Math.cos(third) : second, b = polar ? Math.max(0, second) * Math.sin(third) : third;
    rgb = ok ? oklab(lightness, a, b) : cie(lightness, a, b);
  }
  if (!rgb.every(Number.isFinite)) return invalid();
  return { rgb: rgb.map((value) => clamp(value) * 255), alpha };
}

// ../../../../../../projects/tockteam/src/user-raycast-svg-declarations.ts
function userRaycastSVGDeclarations(source) {
  if (typeof source !== "string" || source.length > 4096 || !source.isWellFormed() || source.includes("\\")) return;
  const parts = [];
  let start = 0, depth = 0, declarations = 0, quote;
  const append = (end) => {
    const value = source.slice(start, end);
    if (value.trim() && ++declarations > 256) return false;
    parts.push(value);
    start = end + 1;
    return true;
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quote !== void 0) {
      if (char === quote) quote = void 0;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === "(") {
      if (++depth > 32) return;
    } else if (char === ")") {
      if (--depth < 0) return;
    } else if (char === ";" && depth === 0 && !append(i)) return;
  }
  if (quote !== void 0 || depth || !append(source.length)) return;
  return Object.freeze(parts);
}

// ../../../../../../projects/tockteam/src/user-raycast-svg-palette.ts
var USER_RAYCAST_SVG_COLOR_NAMES = Object.freeze([
  "raycast-blue",
  "raycast-green",
  "raycast-magenta",
  "raycast-orange",
  "raycast-purple",
  "raycast-red",
  "raycast-yellow",
  "raycast-primary-text",
  "raycast-secondary-text"
]);
function snapshotUserRaycastSVGPalette(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) throw Error("Invalid SVG image palette");
  const result = /* @__PURE__ */ Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    const entry = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== "string" || !USER_RAYCAST_SVG_COLOR_NAMES.includes(key) || !entry?.enumerable || !Object.hasOwn(entry, "value") || typeof entry.value !== "string" || !/^#[\da-f]{8}$/u.test(entry.value)) throw Error("Invalid SVG image palette");
    result[key] = entry.value;
  }
  if (Object.keys(result).length !== USER_RAYCAST_SVG_COLOR_NAMES.length) throw Error("Incomplete SVG image palette");
  return Object.freeze(result);
}
var paintAttributes = /* @__PURE__ */ new Set(["color", "fill", "stroke", "stop-color"]);
var fragmentURL = String.raw`[uU][rR][lL]\(\s*(?:"#[a-zA-Z_][\w.-]{0,127}"|'#[a-zA-Z_][\w.-]{0,127}'|#[a-zA-Z_][\w.-]{0,127})\s*\)`;
var paintValue = `^(\\s*(?:${fragmentURL}\\s+)?)(` + USER_RAYCAST_SVG_COLOR_NAMES.join("|") + ")";
var paintToken = new RegExp(paintValue + "(\\s*)$", "u");
var stylePaintToken = new RegExp(paintValue + String.raw`(\s*(?:!\s*[iI][mM][pP][oO][rR][tT][aA][nN][tT])?\s*)$`, "u");
function resolveUserRaycastSVGPaint(name, value, palette2) {
  let usesPalette = false;
  const paint = (value2, style2 = false) => value2.replace(style2 ? stylePaintToken : paintToken, (_whole, before, token, after) => {
    usesPalette = true;
    return before + (palette2?.[token] ?? token) + after;
  });
  const result = paintAttributes.has(name) ? paint(value) : name === "style" ? (userRaycastSVGDeclarations(value) ?? [value]).map((part) => {
    const colon = part.indexOf(":");
    return colon >= 0 && paintAttributes.has(part.slice(0, colon).trim()) ? part.slice(0, colon + 1) + paint(part.slice(colon + 1), true) : part;
  }).join(";") : value;
  return { value: result, usesPalette };
}

// ../../../../../../projects/tockteam/src/user-raycast-image-color.ts
var named = Object.freeze({
  "raycast-blue": "blue",
  "raycast-green": "green",
  "raycast-magenta": "magenta",
  "raycast-orange": "orange",
  "raycast-purple": "purple",
  "raycast-red": "red",
  "raycast-yellow": "yellow"
});
var invalid2 = () => {
  throw Error("Invalid image tint color");
};
var text = (value) => typeof value === "string" && value.length > 0 && value.length <= 256 && value.isWellFormed() && !value.includes("\0");
function rgba(value) {
  try {
    const literal = value.replace(/[A-Z]/gu, (letter) => letter.toLowerCase());
    const parsed = parseUserRaycastCSSFunction(literal);
    if (parsed) return parsed;
    if (!/^(?:#[\da-f]{3,4}|#[\da-f]{6}(?:[\da-f]{2})?|[a-z]{1,32})$/u.test(literal)) return invalid2();
    const color2 = (0, import_color.default)(literal).rgb();
    const channels = color2.array(), rgb = [channels[0], channels[1], channels[2]], alpha = color2.alpha();
    if (!rgb.every((n) => Number.isFinite(n) && n >= 0 && n <= 255) || !Number.isFinite(alpha) || alpha < 0 || alpha > 1) return invalid2();
    return { rgb, alpha };
  } catch {
    return invalid2();
  }
}
function luminance(rgb) {
  return rgb.reduce((sum, byte, index) => {
    const channel2 = byte / 255, linear = channel2 <= 0.04045 ? channel2 / 12.92 : ((channel2 + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
}
var contrast = (foreground, background) => {
  const over = foreground.rgb.map((n, i) => n * foreground.alpha + background.rgb[i] * (1 - foreground.alpha));
  const a = luminance(over), b = luminance(background.rgb);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};
var hex = (color2) => "#" + [...color2.rgb.map(Math.round), Math.round(color2.alpha * 255)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
function userRaycastSVGLiteralColor(value) {
  const literal = trimUserRaycastCSSWhitespace(value);
  if (!text(literal) || /^(?:currentcolor|none)$/iu.test(literal)) return;
  try {
    return hex(rgba(literal));
  } catch {
    return;
  }
}
function adjusted(color2, background) {
  if (color2.alpha === 0 || contrast(color2, background) >= 3) return color2;
  const black = { rgb: [0, 0, 0], alpha: 1 }, white = { rgb: [255, 255, 255], alpha: 1 };
  const endpoint = contrast(black, background) >= contrast(white, background) ? black : white;
  let alpha = color2.alpha;
  if (contrast({ ...endpoint, alpha }, background) < 3) {
    let low2 = alpha, high2 = 1;
    for (let i = 0; i < 24; i++) {
      const middle = (low2 + high2) / 2;
      if (contrast({ ...endpoint, alpha: middle }, background) >= 3) high2 = middle;
      else low2 = middle;
    }
    alpha = Math.ceil(high2 * 255) / 255;
  }
  const mixed = (amount) => ({ rgb: color2.rgb.map((n, i) => n + (endpoint.rgb[i] - n) * amount), alpha });
  let low = 0, high = 1;
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (contrast(mixed(middle), background) >= 3) high = middle;
    else low = middle;
  }
  return { rgb: mixed(high).rgb.map((n) => endpoint === black ? Math.floor(n) : Math.ceil(n)), alpha };
}
function snapshotContext(context) {
  if (context === null || typeof context !== "object" || Array.isArray(context) || ![null, Object.prototype].includes(Object.getPrototypeOf(context))) return invalid2();
  const fields3 = /* @__PURE__ */ Object.create(null);
  for (const key of Reflect.ownKeys(context)) {
    const property = Object.getOwnPropertyDescriptor(context, key);
    if (typeof key !== "string" || !["mode", "primary", "secondary", "background"].includes(key) || !property?.enumerable || !Object.hasOwn(property, "value")) return invalid2();
    fields3[key] = property.value;
  }
  if (Reflect.ownKeys(fields3).length !== 4 || fields3.mode !== "light" && fields3.mode !== "dark" || !text(fields3.primary) || !text(fields3.secondary) || !text(fields3.background)) return invalid2();
  const primary = rgba(fields3.primary), secondary = rgba(fields3.secondary), background = rgba(fields3.background);
  if (background.alpha !== 1) return invalid2();
  return Object.freeze({ mode: fields3.mode, primary, secondary, background });
}
function resolveImageColor(value, snapshot) {
  const parse = (token2) => {
    const name = trimUserRaycastCSSWhitespace(token2);
    if (name === "raycast-primary-text" || name === "PrimaryText" || name.toLowerCase() === "currentcolor") return snapshot.primary;
    if (name === "raycast-secondary-text" || name === "SecondaryText") return snapshot.secondary;
    const selected = Object.hasOwn(named, name) ? named[name] : name;
    return rgba(selected);
  };
  let token = value, adjust = true;
  if (typeof value === "object") {
    if (Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return invalid2();
    const fields3 = /* @__PURE__ */ Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      const property = Object.getOwnPropertyDescriptor(value, key);
      if (typeof key !== "string" || !["light", "dark", "adjustContrast"].includes(key) || !property?.enumerable || !Object.hasOwn(property, "value")) return invalid2();
      fields3[key] = property.value;
    }
    if (!text(fields3.light) || !text(fields3.dark) || fields3.adjustContrast != null && typeof fields3.adjustContrast !== "boolean") return invalid2();
    parse(fields3.light);
    parse(fields3.dark);
    token = fields3[snapshot.mode];
    adjust = fields3.adjustContrast !== false;
  }
  if (!text(token)) return invalid2();
  const color2 = parse(token), background = snapshot.background;
  const canonical = rgba(hex(color2));
  return hex(adjust ? adjusted(canonical, background) : canonical);
}
function userRaycastImageColor(value, context) {
  if (value === void 0 || value === null) return;
  return resolveImageColor(value, snapshotContext(context));
}
function userRaycastImagePalette(context) {
  const snapshot = snapshotContext(context);
  const palette2 = /* @__PURE__ */ Object.create(null);
  for (const name of USER_RAYCAST_SVG_COLOR_NAMES) {
    const value = name === "raycast-primary-text" ? "PrimaryText" : name === "raycast-secondary-text" ? "SecondaryText" : name;
    palette2[name] = resolveImageColor(value, snapshot);
  }
  return Object.freeze(palette2);
}

// ../../../../../../projects/tockteam/src/user-raycast-image-tint.ts
function userRaycastImageColorContext(theme) {
  const projection = parseLauncherThemeProjection(theme);
  const tokens = projection.skinId === null ? launcherOriginalThemeTokens(projection.mode) : tockTeamSkin(projection.skinId).palettes[projection.mode].tokens;
  return {
    mode: projection.mode,
    primary: tokens["--dsw-alias-label-primary"],
    secondary: tokens["--dsw-alias-label-secondary"],
    background: tokens["--dsw-alias-bg-overlay"]
  };
}
function userRaycastImageThemePalette(theme) {
  return userRaycastImagePalette(userRaycastImageColorContext(theme));
}
function userRaycastImageTint(value, theme) {
  const projection = parseLauncherThemeProjection(theme);
  if (value === void 0 || value === null) return;
  return userRaycastImageColor(value, userRaycastImageColorContext(projection));
}

// ../../../../../../projects/tockteam/src/user-raycast-file-icon.ts
import { crc32 } from "node:zlib";
var PNG_DEPTHS = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
function hasFileIconPNGChunks(bytes) {
  let dataBytes = 0, sawData = false, endedData = false, palette2 = false;
  for (let offset = 8; offset + 12 <= bytes.length; ) {
    const size = bytes.readUInt32BE(offset), end = offset + 12 + size, kind = bytes.toString("latin1", offset + 4, offset + 8);
    if (end > bytes.length || !/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(kind) || crc32(bytes.subarray(offset + 4, end - 4)) !== bytes.readUInt32BE(end - 4)) return false;
    if (kind === "IHDR") {
      if (offset !== 8 || size !== 13 || !PNG_DEPTHS[bytes[25]]?.includes(bytes[24]) || bytes[26] !== 0 || bytes[27] !== 0 || bytes[28] > 1) return false;
    } else if (kind === "PLTE") {
      if (palette2 || sawData || !size || size % 3 || size > 768 || bytes[25] === 0 || bytes[25] === 4 || bytes[25] === 3 && size / 3 > 2 ** bytes[24]) return false;
      palette2 = true;
    } else if (kind === "IDAT") {
      if (endedData || bytes[25] === 3 && !palette2) return false;
      sawData = true;
      dataBytes += size;
    } else if (kind === "IEND") return size === 0 && dataBytes > 0 && end === bytes.length;
    else {
      if (/^[A-Z]/.test(kind)) return false;
      if (sawData) endedData = true;
    }
    offset = end;
  }
  return false;
}

// ../../../../../../projects/tockteam/src/user-raycast-menu-raster.ts
var side = (value, maxDimension) => value > 0 && value <= maxDimension;
var block = (bytes, start) => {
  for (let offset = start; offset < bytes.length; ) {
    const size = bytes[offset++];
    if (!size) return offset;
    if (offset + size > bytes.length) return;
    offset += size;
  }
};
function orientation(bytes) {
  const data = bytes.subarray(bytes.subarray(0, 6).toString("hex") === "457869660000" ? 6 : 0);
  const little = data.subarray(0, 2).toString("latin1") === "II";
  if (data.length < 8 || !little && data.subarray(0, 2).toString("latin1") !== "MM") return 1;
  const u16 = (offset) => little ? data.readUInt16LE(offset) : data.readUInt16BE(offset);
  const u32 = (offset) => little ? data.readUInt32LE(offset) : data.readUInt32BE(offset);
  if (u16(2) !== 42) return 1;
  const start = u32(4);
  if (start < 8 || start + 2 > data.length) return 1;
  const count = u16(start);
  if (count > 256 || start + 2 + count * 12 > data.length) return 1;
  let result = 1, seen = false;
  for (let index = 0; index < count; index++) {
    const offset = start + 2 + index * 12;
    if (u16(offset) !== 274) continue;
    if (seen || u16(offset + 2) !== 3 || u32(offset + 4) !== 1) return 1;
    seen = true;
    result = u16(offset + 8);
    if (result < 1 || result > 8) return 1;
  }
  return result;
}
function jpeg(bytes, maxDimension) {
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 65496) return;
  const chunks = [bytes.subarray(0, 2)];
  let width = 0, height = 0, angle = 1, scan = false, sawScan = false;
  for (let offset = 2; offset < bytes.length; ) {
    if (scan) {
      const start = offset;
      while (offset < bytes.length) {
        if (bytes[offset] !== 255) {
          offset++;
          continue;
        }
        const marker = offset++;
        while (offset < bytes.length && bytes[offset] === 255) offset++;
        if (offset >= bytes.length) return;
        const code2 = bytes[offset];
        if (code2 === 0 || code2 === 1 || code2 >= 208 && code2 <= 215) {
          offset++;
          continue;
        }
        offset = marker;
        break;
      }
      if (offset >= bytes.length) return;
      chunks.push(bytes.subarray(start, offset));
      scan = false;
    }
    if (bytes[offset++] !== 255) return;
    while (offset < bytes.length && bytes[offset] === 255) offset++;
    if (offset >= bytes.length) return;
    const code = bytes[offset++];
    if (code === 217) return width && sawScan && offset === bytes.length ? { bytes: Buffer.concat([...chunks, Buffer.from([255, 217])]), width, height, frames: 1, orientation: angle } : void 0;
    if (code === 0 || code === 216 || code >= 208 && code <= 215 || offset + 2 > bytes.length) return;
    if (code === 1) {
      chunks.push(Buffer.from([255, 1]));
      continue;
    }
    const size = bytes.readUInt16BE(offset), end = offset + size;
    if (size < 2 || end > bytes.length) return;
    const data = bytes.subarray(offset + 2, end);
    const sof = code >= 192 && code <= 207 && ![196, 200, 204].includes(code);
    if (sof) {
      if (width || data.length < 6 || data[0] < 1 || data[0] > 16 || data[5] < 1 || data[5] > 4 || size !== 8 + data[5] * 3) return;
      height = data.readUInt16BE(1);
      width = data.readUInt16BE(3);
      if (!side(width, maxDimension) || !side(height, maxDimension)) return;
    }
    if (code === 218) {
      if (!width || data.length < 4 || !data[0] || data[0] > 4 || size !== 6 + data[0] * 2) return;
      scan = true;
      sawScan = true;
    }
    if (code === 220 && (data.length !== 2 || data.readUInt16BE(0) !== height) || code === 222 || code === 223) return;
    if (code === 225 && data.subarray(0, 6).toString("hex") === "457869660000") angle = orientation(data);
    const adobe = code === 238 && data.length === 12 && data.subarray(0, 5).toString("latin1") === "Adobe" && data[11] <= 2;
    if (!(code >= 224 && code <= 239 || code === 254) || adobe) chunks.push(Buffer.from([255, code]), bytes.subarray(offset, end));
    offset = end;
  }
}
function gif(bytes, maxDimension) {
  if (bytes.length < 14 || !["GIF87a", "GIF89a"].includes(bytes.toString("latin1", 0, 6))) return;
  const width = bytes.readUInt16LE(6), height = bytes.readUInt16LE(8);
  if (!side(width, maxDimension) || !side(height, maxDimension)) return;
  const colors = bytes[10] & 128 ? 1 << (bytes[10] & 7) + 1 : 0;
  let offset = 13 + colors * 3, frames = 0, transparency;
  if (offset > bytes.length || colors && bytes[11] >= colors) return;
  const chunks = [bytes.subarray(0, offset)];
  while (offset < bytes.length) {
    const start = offset, kind = bytes[offset++];
    if (kind === 59) return frames && offset === bytes.length ? { bytes: Buffer.concat([...chunks, Buffer.from([kind])]), width, height, frames, orientation: 1 } : void 0;
    if (kind === 33) {
      if (offset >= bytes.length) return;
      const label = bytes[offset++], end2 = block(bytes, offset);
      if (end2 === void 0) return;
      if (label === 249) {
        if (bytes[offset] !== 4 || end2 !== offset + 6 || bytes[offset + 1] & 224 || (bytes[offset + 1] >> 2 & 7) > 3 || transparency !== void 0) return;
        transparency = bytes[offset + 1] & 1 ? bytes[offset + 4] : -1;
      } else if (label === 1) {
        if (bytes[offset] !== 12 || !colors || ++frames > 128) return;
        const x2 = bytes.readUInt16LE(offset + 1), y2 = bytes.readUInt16LE(offset + 3), w2 = bytes.readUInt16LE(offset + 5), h2 = bytes.readUInt16LE(offset + 7);
        if (!w2 || !h2 || x2 + w2 > width || y2 + h2 > height || !bytes[offset + 9] || !bytes[offset + 10] || bytes[offset + 11] >= colors || bytes[offset + 12] >= colors || transparency !== void 0 && transparency >= colors) return;
        transparency = void 0;
      } else if (label === 255 && bytes[offset] !== 11) return;
      if (label === 249 || label === 1) chunks.push(bytes.subarray(start, end2));
      offset = end2;
      continue;
    }
    if (kind !== 44 || offset + 9 > bytes.length || ++frames > 128) return;
    const x = bytes.readUInt16LE(offset), y = bytes.readUInt16LE(offset + 2), w = bytes.readUInt16LE(offset + 4), h = bytes.readUInt16LE(offset + 6), packed = bytes[offset + 8];
    if (!w || !h || x + w > width || y + h > height || packed & 24) return;
    const localColors = packed & 128 ? 1 << (packed & 7) + 1 : colors;
    if (!localColors || transparency !== void 0 && transparency >= localColors) return;
    offset += 9 + (packed & 128 ? localColors * 3 : 0);
    if (offset >= bytes.length || bytes[offset] < 2 || bytes[offset] > 8) return;
    const dataStart = ++offset, end = block(bytes, offset);
    if (end === void 0 || end === dataStart + 1) return;
    chunks.push(bytes.subarray(start, end));
    offset = end;
    transparency = void 0;
  }
}
function riffChunks(bytes) {
  const chunks = [];
  for (let offset = 0; offset < bytes.length; ) {
    if (offset + 8 > bytes.length) return;
    const size = bytes.readUInt32LE(offset + 4), end = offset + 8 + size, next = end + (size & 1);
    if (next > bytes.length || size & 1 && bytes[end] !== 0) return;
    chunks.push({ kind: bytes.toString("latin1", offset, offset + 4), data: bytes.subarray(offset + 8, end) });
    offset = next;
  }
  return chunks;
}
var riffChunk = ({ kind, data }) => {
  const bytes = Buffer.alloc(8 + data.length + (data.length & 1));
  bytes.write(kind, 0, "ascii");
  bytes.writeUInt32LE(data.length, 4);
  data.copy(bytes, 8);
  return bytes;
};
function webpFrame(chunks, maxDimension) {
  let alpha = false, image;
  for (const { kind, data } of chunks) {
    if (kind === "ALPH") {
      if (alpha || image || data.length < 1 || data[0] & 192 || (data[0] & 3) > 1 || (data[0] >> 4 & 3) > 1) return;
      alpha = true;
      continue;
    }
    if (image || kind !== "VP8 " && kind !== "VP8L") return;
    if (kind === "VP8 ") {
      if (data.length < 10 || data[0] & 1 || data.toString("hex", 3, 6) !== "9d012a") return;
      image = { width: data.readUInt16LE(6) & 16383, height: data.readUInt16LE(8) & 16383 };
    } else {
      if (alpha || data.length < 5 || data[0] !== 47 || data[4] & 224) return;
      const value = data.readUInt32LE(1);
      image = { width: (value & 16383) + 1, height: (value >>> 14 & 16383) + 1 };
    }
  }
  return image && side(image.width, maxDimension) && side(image.height, maxDimension) ? image : void 0;
}
function webp(bytes, maxDimension) {
  if (bytes.length < 20 || bytes.toString("latin1", 0, 4) !== "RIFF" || bytes.readUInt32LE(4) !== bytes.length - 8 || bytes.toString("latin1", 8, 12) !== "WEBP") return;
  const chunks = riffChunks(bytes.subarray(12));
  if (!chunks?.length) return;
  let width = 0, height = 0, frames = 0, angle = 1, animation = false, control2 = false;
  const output = [], still = [];
  for (let index = 0; index < chunks.length; index++) {
    const entry = chunks[index], { kind, data } = entry;
    if (kind === "VP8X") {
      if (index || data.length !== 10 || data[0] & 193 || data[1] || data[2] || data[3]) return;
      width = data.readUIntLE(4, 3) + 1;
      height = data.readUIntLE(7, 3) + 1;
      animation = Boolean(data[0] & 2);
      if (!side(width, maxDimension) || !side(height, maxDimension)) return;
      const header2 = Buffer.from(data);
      header2[0] = header2[0] & ~44;
      output.push({ kind, data: header2 });
      continue;
    }
    if (kind === "ANIM") {
      if (!animation || control2 || frames || data.length !== 6) return;
      control2 = true;
      output.push(entry);
      continue;
    }
    if (kind === "ANMF") {
      if (!animation || !control2 || data.length < 24 || ++frames > 128 || data[15] & 252) return;
      const x = data.readUIntLE(0, 3) * 2, y = data.readUIntLE(3, 3) * 2, w = data.readUIntLE(6, 3) + 1, h = data.readUIntLE(9, 3) + 1;
      const nested = riffChunks(data.subarray(16))?.filter((value) => ["ALPH", "VP8 ", "VP8L"].includes(value.kind)), image = nested && webpFrame(nested, maxDimension);
      if (!image || image.width !== w || image.height !== h || x + w > width || y + h > height) return;
      output.push({ kind, data: Buffer.concat([data.subarray(0, 16), ...nested.map(riffChunk)]) });
      continue;
    }
    if (["ALPH", "VP8 ", "VP8L"].includes(kind)) {
      if (animation) return;
      still.push(entry);
      output.push(entry);
      continue;
    }
    if (kind === "EXIF") angle = orientation(data);
  }
  if (!animation) {
    const image = webpFrame(still, maxDimension);
    if (!image || width && (image.width !== width || image.height !== height)) return;
    width = image.width;
    height = image.height;
    frames = 1;
  } else if (!frames || still.length) return;
  const body = Buffer.concat([Buffer.from("WEBP"), ...output.map(riffChunk)]), header = Buffer.alloc(8);
  header.write("RIFF");
  header.writeUInt32LE(body.length, 4);
  return { bytes: Buffer.concat([header, body]), width, height, frames, orientation: angle };
}
function userRaycastMenuRaster(bytes, mime, maxDimension = 256) {
  if (maxDimension !== 256 && maxDimension !== 4096) return;
  if (bytes.length > 65536) return;
  return mime === "image/jpeg" ? jpeg(bytes, maxDimension) : mime === "image/gif" ? gif(bytes, maxDimension) : mime === "image/webp" ? webp(bytes, maxDimension) : void 0;
}

// ../../../../../../projects/tockteam/src/user-raycast-menu-image-data.ts
function png(source, maxDimension) {
  if (typeof source !== "string" || source.length > 87500) return;
  const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(source);
  if (!match || match[1].length % 4) return;
  const bytes = Buffer.from(match[1], "base64");
  if (bytes.length < 45 || bytes.length > 65536 || bytes.toString("base64") !== match[1] || userRaycastRasterMime(bytes) !== "image/png") return;
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  if (!width || !height || width > maxDimension || height > maxDimension || !hasFileIconPNGChunks(bytes)) return;
  const chunks = [bytes.subarray(0, 8)];
  let palette2 = 0, sawData = false, transparency = false;
  for (let offset = 8; offset < bytes.length; ) {
    const size = bytes.readUInt32BE(offset), end = offset + size + 12, kind = bytes.toString("ascii", offset + 4, offset + 8);
    if (kind === "PLTE") palette2 = size / 3;
    if (kind === "IDAT") sawData = true;
    if (["IHDR", "PLTE", "IDAT", "IEND"].includes(kind)) chunks.push(bytes.subarray(offset, end));
    else if (kind === "tRNS") {
      if (transparency || sawData || !(bytes[25] === 0 && size === 2 || bytes[25] === 2 && size === 6 || bytes[25] === 3 && size > 0 && size <= palette2)) return;
      transparency = true;
      chunks.push(bytes.subarray(offset, end));
    }
    offset = end;
  }
  return { encoded: "data:image/png;base64," + Buffer.concat(chunks).toString("base64"), pixels: width * height };
}
function userRaycastMenuImageData(source, maxDimension = 256) {
  if (maxDimension !== 256 && maxDimension !== 4096) return;
  if (typeof source !== "string") return;
  if (source.startsWith("data:image/png;")) {
    const result = png(source, maxDimension);
    return result && { ...result, orientation: 1 };
  }
  if (source.length > 87500) return;
  const match = /^data:(image\/(?:jpeg|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(source);
  if (!match || match[2].length % 4) return;
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.toString("base64") !== match[2] || userRaycastRasterMime(bytes) !== match[1]) return;
  const value = userRaycastMenuRaster(bytes, match[1], maxDimension);
  return value && { encoded: `data:${match[1]};base64,${value.bytes.toString("base64")}`, pixels: value.width * value.height * value.frames, orientation: value.orientation };
}

// ../../../../../../projects/tockteam/src/user-raycast-svg-geometry.ts
var identity = Object.freeze([1, 0, 0, 1, 0, 0]);
var bounded = (n) => Number.isFinite(n) && Math.abs(n) <= 1e9;
var space = /[\t\n\r ]/;
var numeric2 = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
function userRaycastSVGViewport(viewBox, width, height, aspect2 = "xMidYMid meet") {
  if (![width, height].every((n) => Number.isFinite(n) && n > 0 && n <= 4096) || width * height > 8 * 1024 * 1024) return;
  if (aspect2.length > 4096) return;
  const alignment = /^(?:defer[\t\n\r ]+)?(none|x(?:Min|Mid|Max)Y(?:Min|Mid|Max))(?:[\t\n\r ]+(meet|slice))?$/.exec(aspect2.replace(/^[\t\n\r ]+|[\t\n\r ]+$/g, ""));
  if (!alignment) return;
  if (viewBox === void 0) return identity;
  if (viewBox.length > 4096) return;
  const box = numbers(viewBox, 4);
  if (!box || box.length !== 4) return;
  const [x, y, w, h] = box;
  if (w <= 0 || h <= 0 || w > 4096 || h > 4096 || w * h > 8 * 1024 * 1024) return;
  let sx = width / w, sy = height / h, dx = 0, dy = 0;
  if (alignment[1] !== "none") {
    sx = sy = alignment[2] === "slice" ? Math.max(sx, sy) : Math.min(sx, sy);
    const fraction = (part) => part === "Min" ? 0 : part === "Mid" ? 0.5 : 1;
    dx = (width - sx * w) * fraction(alignment[1].slice(1, 4));
    dy = (height - sy * h) * fraction(alignment[1].slice(5, 8));
  }
  return multiplyUserRaycastSVGMatrix(identity, [sx, 0, 0, sy, dx - x * sx, dy - y * sy]);
}
function numbers(source, limit) {
  const result = [];
  let at = 0;
  while (at < source.length && space.test(source[at])) at++;
  while (at < source.length) {
    numeric2.lastIndex = at;
    const match = numeric2.exec(source);
    if (!match || result.length === limit) return;
    const value = Number(match[0]);
    if (!bounded(value)) return;
    result.push(value);
    at = numeric2.lastIndex;
    const end = at;
    while (at < source.length && space.test(source[at])) at++;
    if (at === source.length) break;
    if (source[at] === ",") {
      at++;
      while (at < source.length && space.test(source[at])) at++;
      if (at === source.length) return;
    } else if (at === end) return;
  }
  return result;
}
function multiplyUserRaycastSVGMatrix(a, b) {
  const value = [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  return value.every(bounded) ? Object.freeze(value.map((n) => n === 0 ? 0 : n)) : void 0;
}
function userRaycastSVGTransform(source) {
  if (typeof source !== "string" || source.length > 4096) return;
  let at = 0, count = 0, result = identity;
  while (at < source.length && space.test(source[at])) at++;
  while (at < source.length) {
    const match = /^(matrix|translate|scale|rotate|skewX|skewY)[\t\n\r ]*\(([^()]*)\)/.exec(source.slice(at));
    if (!match || ++count > 256) return;
    const values = numbers(match[2], 6);
    if (!values) return;
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = values;
    let next;
    switch (match[1]) {
      case "matrix":
        if (values.length !== 6) return;
        next = [a, b, c, d, e, f];
        break;
      case "translate":
        if (values.length < 1 || values.length > 2) return;
        next = [1, 0, 0, 1, a, b];
        break;
      case "scale":
        if (values.length < 1 || values.length > 2) return;
        next = [a, 0, 0, values.length === 1 ? a : b, 0, 0];
        break;
      case "rotate": {
        if (values.length !== 1 && values.length !== 3) return;
        const angle = a % 360 * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
        next = [cos, sin, -sin, cos, b - cos * b + sin * c, c - sin * b - cos * c];
        break;
      }
      default: {
        if (values.length !== 1) return;
        const tangent = Math.tan(a % 360 * Math.PI / 180);
        next = match[1] === "skewX" ? [1, 0, tangent, 1, 0, 0] : [1, tangent, 0, 1, 0, 0];
        break;
      }
    }
    const product = multiplyUserRaycastSVGMatrix(result, next);
    if (!product) return;
    result = product;
    at += match[0].length;
    while (at < source.length && space.test(source[at])) at++;
    if (source[at] === ",") {
      at++;
      while (at < source.length && space.test(source[at])) at++;
      if (at === source.length) return;
    }
  }
  return result;
}

// ../../../../../../projects/tockteam/src/user-raycast-svg-path.ts
var number2 = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
var finite = (value) => Number.isFinite(value) && Math.abs(value) <= 1e9;
var whitespace = (value) => /[\t\n\r ]/.test(value);
function arc(x, y, rx, ry, rotation, large, sweep, endX, endY) {
  if (x === endX && y === endY) return [];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (!rx || !ry) return [[1, endX, endY]];
  const phi = rotation % 360 * Math.PI / 180, cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x - endX) / 2, dy = (y - endY) / 2, px = cos * dx + sin * dy, py = -sin * dx + cos * dy;
  const scale = Math.hypot(px / rx, py / ry);
  if (!Number.isFinite(scale)) return;
  if (scale > 1) {
    rx *= scale;
    ry *= scale;
  }
  const nx = px / rx, ny = py / ry, norm = nx * nx + ny * ny;
  if (norm === 0) return [[1, endX, endY]];
  const factor = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (1 - norm) / norm));
  const localX = factor * rx * ny, localY = -factor * ry * nx;
  const centerX = cos * localX - sin * localY + (x + endX) / 2, centerY = sin * localX + cos * localY + (y + endY) / 2;
  const ux = (px - localX) / rx, uy = (py - localY) / ry, vx = (-px - localX) / rx, vy = (-py - localY) / ry;
  let theta = Math.atan2(uy, ux), delta = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  if (sweep && delta < 0) delta += 2 * Math.PI;
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  const count = Math.ceil(Math.abs(delta) / (Math.PI / 2)), step = delta / count, alpha = 4 / 3 * Math.tan(step / 4);
  const point = (t) => [centerX + rx * cos * Math.cos(t) - ry * sin * Math.sin(t), centerY + rx * sin * Math.cos(t) + ry * cos * Math.sin(t)];
  const derivative = (t) => [-rx * cos * Math.sin(t) - ry * sin * Math.cos(t), -rx * sin * Math.sin(t) + ry * cos * Math.cos(t)];
  const result = [];
  for (let i = 0; i < count; i++) {
    const next = theta + step, from = i === 0 ? [x, y] : point(theta), to = i === count - 1 ? [endX, endY] : point(next);
    const a = derivative(theta), b = derivative(next);
    result.push([2, from[0] + alpha * a[0], from[1] + alpha * a[1], to[0] - alpha * b[0], to[1] - alpha * b[1], to[0], to[1]]);
    theta = next;
  }
  return result.every((command) => command.every(finite)) ? result : void 0;
}
function userRaycastSVGPath(source) {
  if (typeof source !== "string" || source.length > 4096) return;
  let at = 0, x = 0, y = 0, startX = 0, startY = 0, command = "", previous = "", cx = 0, cy = 0, qx = 0, qy = 0;
  const commands = [];
  const space2 = () => {
    while (at < source.length && whitespace(source[at])) at++;
  };
  const read = (comma, flag = false) => {
    space2();
    if (source[at] === ",") {
      if (!comma) return;
      at++;
      space2();
    }
    if (flag) {
      const value2 = source[at];
      if (value2 !== "0" && value2 !== "1") return;
      at++;
      return Number(value2);
    }
    number2.lastIndex = at;
    const match = number2.exec(source);
    if (!match) return;
    at = number2.lastIndex;
    const value = Number(match[0]);
    return finite(value) ? value : void 0;
  };
  space2();
  if (!source.slice(at).trim() || source.slice(at).trim() === "none") return Object.freeze(commands);
  while (at < source.length) {
    space2();
    if (at === source.length) break;
    const explicit = /[a-zA-Z]/.test(source[at]);
    if (explicit) command = source[at++];
    if (!/^[mMlLhHvVcCsSqQtTaAzZ]$/.test(command) || commands.length === 0 && command.toLowerCase() !== "m") return;
    const kind = command.toLowerCase(), relative = command === kind;
    if (kind === "z") {
      commands.push([3]);
      x = startX;
      y = startY;
      command = "";
      previous = kind;
      continue;
    }
    const count = kind === "h" || kind === "v" ? 1 : kind === "c" ? 6 : kind === "s" || kind === "q" ? 4 : kind === "a" ? 7 : 2;
    const values = [];
    for (let i = 0; i < count; i++) {
      const value = read(i > 0 || !explicit, kind === "a" && (i === 3 || i === 4));
      if (value === void 0) return;
      values.push(value);
    }
    const a = values[0], b = values[1];
    const px = (i) => values[i] + (relative ? x : 0);
    const py = (i) => values[i] + (relative ? y : 0);
    if (kind === "h" || kind === "v") {
      if (kind === "h") x = relative ? x + a : a;
      else y = relative ? y + a : a;
      commands.push([1, x, y]);
    } else if (kind === "a") {
      const endX = px(5), endY = py(6);
      if (!finite(endX) || !finite(endY)) return;
      const segments = arc(x, y, a, b, values[2], values[3], values[4], endX, endY);
      if (!segments) return;
      commands.push(...segments);
      x = endX;
      y = endY;
    } else if (kind === "c" || kind === "s") {
      const smooth = kind === "s", reflect = previous === "c" || previous === "s";
      const firstX = smooth ? reflect ? 2 * x - cx : x : px(0);
      const firstY = smooth ? reflect ? 2 * y - cy : y : py(1);
      cx = px(smooth ? 0 : 2);
      cy = py(smooth ? 1 : 3);
      const endX = px(smooth ? 2 : 4), endY = py(smooth ? 3 : 5);
      commands.push([2, firstX, firstY, cx, cy, endX, endY]);
      x = endX;
      y = endY;
    } else if (kind === "q" || kind === "t") {
      const smooth = kind === "t", reflect = previous === "q" || previous === "t";
      qx = smooth ? reflect ? 2 * x - qx : x : px(0);
      qy = smooth ? reflect ? 2 * y - qy : y : py(1);
      const endX = px(smooth ? 0 : 2), endY = py(smooth ? 1 : 3);
      commands.push([2, x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), endX + 2 / 3 * (qx - endX), endY + 2 / 3 * (qy - endY), endX, endY]);
      x = endX;
      y = endY;
    } else {
      x = relative ? x + a : a;
      y = relative ? y + b : b;
      commands.push([kind === "m" ? 0 : 1, x, y]);
      if (kind === "m") {
        startX = x;
        startY = y;
        command = relative ? "l" : "L";
      }
    }
    previous = kind;
    if (!commands.at(-1).every(finite) || commands.length > 4096) return;
  }
  return Object.freeze(commands.map((value) => Object.freeze(value)));
}

// ../../../../../../projects/tockteam/src/user-raycast-svg-values.ts
function userRaycastSVGOpacity(source) {
  if (typeof source !== "string" || source.length > 4096) return;
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(%)?$/.exec(trimUserRaycastCSSWhitespace(source));
  if (!match) return;
  const value = Number(match[1]) / (match[2] ? 100 : 1);
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : void 0;
}
function solid(source) {
  const keyword = source.toLowerCase();
  if (keyword === "none") return "none";
  if (keyword === "currentcolor") return "currentColor";
  const color2 = userRaycastSVGLiteralColor(source);
  return color2 === void 0 ? void 0 : `#${color2.slice(1)}`;
}
function userRaycastSVGPaint(source) {
  if (typeof source !== "string" || source.length > 4096) return;
  const value = trimUserRaycastCSSWhitespace(source), literal = solid(value);
  if (literal !== void 0) return literal;
  const reference2 = /^url\([\t\n\r ]*(?:"#([a-zA-Z_][\w.-]{0,127})"|'#([a-zA-Z_][\w.-]{0,127})'|#([a-zA-Z_][\w.-]{0,127}))[\t\n\r ]*\)(?:[\t\n\r ]+(.*))?$/i.exec(value);
  if (!reference2) return;
  const fallback = reference2[4] === void 0 ? null : solid(trimUserRaycastCSSWhitespace(reference2[4]));
  if (fallback === void 0) return;
  return Object.freeze({ ref: reference2[1] ?? reference2[2] ?? reference2[3], fallback });
}
var lengths = Object.freeze({
  "": [1, "px"],
  px: [1, "px"],
  "%": [1, "%"],
  em: [1, "em"],
  ex: [1, "ex"],
  in: [96, "px"],
  cm: [96 / 2.54, "px"],
  mm: [96 / 25.4, "px"],
  pt: [96 / 72, "px"],
  pc: [16, "px"]
});
function userRaycastSVGLength(source) {
  if (typeof source !== "string" || source.length > 4096) return;
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(px|%|em|ex|in|cm|mm|pt|pc)?$/i.exec(trimUserRaycastCSSWhitespace(source));
  if (!match) return;
  const [factor, unit] = lengths[match[2]?.toLowerCase() ?? ""], value = Number(match[1]) * factor;
  if (!Number.isFinite(value) || Math.abs(value) > 1e9) return;
  return Object.freeze([value === 0 ? 0 : value, unit]);
}

// ../../../../../../projects/tockteam/src/user-raycast-svg-font-values.ts
var generics = ["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded", "math"];
var genericNames = new Set(generics);
var tooLong = (source) => typeof source !== "string" || source.length > 4096 || !source.isWellFormed();
var cssWide = /* @__PURE__ */ new Set(["inherit", "initial", "unset", "revert", "revert-layer", "default"]);
var sizeKeywords = /* @__PURE__ */ new Set(["xx-small", "x-small", "small", "medium", "large", "x-large", "xx-large", "xxx-large", "smaller", "larger"]);
var weightKeywords = /* @__PURE__ */ new Set(["normal", "bold", "bolder", "lighter"]);
var control = /[\u0000-\u001f\u007f-\u009f]/u;
var whitespace2 = /[\t\n\f\r ]/u;
var forbiddenControl = /[\u0000-\u0008\u000b\u000e-\u001f\u007f-\u009f]/u;
var identifier = /^(?:--|-?[a-zA-Z_\u0080-\u{10ffff}])[a-zA-Z0-9_\u0080-\u{10ffff}-]*$/u;
var fontNumber = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/u;
var encoder = new TextEncoder();
function familyName(source) {
  const value = trimUserRaycastCSSWhitespace(source);
  if (!value) return;
  const first = value[0];
  let name;
  if (first === '"' || first === "'") {
    if (value.length < 2 || value.at(-1) !== first) return;
    name = value.slice(1, -1);
    if (name.includes(first) || name.includes("\\") || control.test(name)) return;
  } else {
    if (value.includes('"') || value.includes("'") || value.includes("\\") || forbiddenControl.test(value)) return;
    name = value.replace(/[\t\n\f\r ]+/gu, " ");
    const words = name.split(" ");
    const lower = name.toLowerCase();
    if (words.length === 1 && genericNames.has(lower)) return Object.freeze({ kind: "generic", name: lower });
    if (words.some((word) => !identifier.test(word) || cssWide.has(word.toLowerCase()) || genericNames.has(word.toLowerCase()))) return;
  }
  if (encoder.encode(name).byteLength > 256) return;
  return Object.freeze({ kind: "family", name });
}
function userRaycastSVGFontFamily(source) {
  if (tooLong(source)) return;
  const entries = [];
  let start = 0, quote;
  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    if (quote !== void 0) {
      if (char === "\\") return;
      if (char === quote) quote = void 0;
      else if (control.test(char)) return;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === ",") {
      entries.push(source.slice(start, index));
      start = index + 1;
    } else if (control.test(char) && !whitespace2.test(char)) return;
  }
  if (quote !== void 0) return;
  entries.push(source.slice(start));
  if (entries.length > 16) return;
  const names = [];
  for (const entry of entries) {
    const value = familyName(entry);
    if (value === void 0) return;
    names.push(value);
  }
  return Object.freeze(names);
}
function userRaycastSVGFontSize(source) {
  if (tooLong(source)) return;
  const value = trimUserRaycastCSSWhitespace(source), keyword = value.toLowerCase();
  if (sizeKeywords.has(keyword)) return keyword;
  const length = userRaycastSVGLength(value);
  return length && length[0] >= 0 ? length : void 0;
}
function userRaycastSVGFontWeight(source) {
  if (tooLong(source)) return;
  const value = trimUserRaycastCSSWhitespace(source), keyword = value.toLowerCase();
  if (weightKeywords.has(keyword)) return keyword;
  if (!fontNumber.test(value)) return;
  const numeric3 = Number(value);
  return Number.isFinite(numeric3) && numeric3 >= 1 && numeric3 <= 1e3 ? numeric3 : void 0;
}

// ../../../../../../projects/tockteam/src/user-raycast-svg-style.ts
var oneOf = (values) => (source) => {
  const value = source.toLowerCase();
  return values.includes(value) ? value : void 0;
};
var nonnegative = (source) => {
  const value = userRaycastSVGLength(source);
  return value && value[0] >= 0 ? value : void 0;
};
var color = (source) => {
  const value = userRaycastSVGPaint(source);
  return typeof value === "string" && value !== "none" ? value : void 0;
};
var reference = (source) => {
  const value = userRaycastSVGPaint(source);
  if (value === "none") return value;
  return typeof value === "object" && value.fallback === null ? Object.freeze({ ref: value.ref }) : void 0;
};
var miter = (source) => {
  if (!/^[+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(source)) return;
  const value = Number(source);
  return value >= 1 && value <= 1e9 ? value : void 0;
};
function dashes(source) {
  if (source.toLowerCase() === "none") return Object.freeze([]);
  if (!source || /^,|,$|,[\t\n\r ]*,/.test(source)) return;
  const tokens = source.split(/[\t\n\r ,]+/);
  if (tokens.length > 256) return;
  const values = [];
  for (const token of tokens) {
    const value = nonnegative(token);
    if (!value) return;
    values.push(value);
  }
  if (values.every((value) => value[0] === 0)) return Object.freeze([]);
  return Object.freeze(values.length % 2 ? [...values, ...values] : values);
}
var parsers = {
  fill: userRaycastSVGPaint,
  stroke: userRaycastSVGPaint,
  opacity: userRaycastSVGOpacity,
  "fill-opacity": userRaycastSVGOpacity,
  "fill-rule": oneOf(["nonzero", "evenodd"]),
  "stroke-opacity": userRaycastSVGOpacity,
  "stroke-width": nonnegative,
  "stroke-linecap": oneOf(["butt", "round", "square"]),
  "stroke-linejoin": oneOf(["miter", "round", "bevel", "miter-clip", "arcs"]),
  "stroke-miterlimit": miter,
  "stroke-dasharray": dashes,
  "stroke-dashoffset": userRaycastSVGLength,
  "clip-path": reference,
  "clip-rule": oneOf(["nonzero", "evenodd"]),
  mask: reference,
  color,
  "stop-color": color,
  "stop-opacity": userRaycastSVGOpacity,
  "vector-effect": oneOf(["none", "non-scaling-stroke"]),
  "text-anchor": oneOf(["start", "middle", "end"]),
  "dominant-baseline": oneOf(["auto", "use-script", "no-change", "reset-size", "ideographic", "alphabetic", "hanging", "mathematical", "central", "middle", "text-after-edge", "text-before-edge"]),
  "font-family": userRaycastSVGFontFamily,
  "font-size": userRaycastSVGFontSize,
  "font-weight": userRaycastSVGFontWeight,
  "letter-spacing": (source) => {
    if (source.toLowerCase() === "normal") return "normal";
    const value = userRaycastSVGLength(source);
    return value && value[1] !== "%" ? value : void 0;
  }
};
var global = (value) => {
  switch (value.toLowerCase()) {
    case "inherit":
      return "inherit";
    case "initial":
      return "initial";
    case "unset":
      return "unset";
    case "revert":
      return "revert";
    case "revert-layer":
      return "revert-layer";
    default:
      return;
  }
};
function userRaycastSVGStyle(attrs) {
  const entries = Object.entries(attrs);
  if (entries.length > 32 || entries.some(([, value]) => typeof value !== "string" || value.length > 4096)) throw Error("SVG presentation input exceeds normalization limits");
  const declarations = userRaycastSVGDeclarations(attrs.style ?? "");
  if (!declarations) throw Error("SVG presentation input exceeds normalization limits or has invalid declaration syntax");
  const result = {};
  const attributes2 = {};
  const priority = {};
  const assign = (key, source, important, inline = false) => {
    if (priority[key] && !important) return;
    const value = trimUserRaycastCSSWhitespace(source), parsed = global(value) ?? parsers[key](value);
    if (parsed === void 0) return;
    result[key] = inline && parsed === "revert-layer" ? attributes2[key] ?? "revert" : parsed;
    priority[key] = important;
  };
  for (const [name, value] of entries) if (Object.hasOwn(parsers, name)) assign(name, value, false);
  Object.assign(attributes2, result);
  for (const declaration of declarations) {
    const colon = declaration.indexOf(":"), name = trimUserRaycastCSSWhitespace(declaration.slice(0, colon)).toLowerCase();
    if (colon < 1 || !Object.hasOwn(parsers, name)) continue;
    const value = declaration.slice(colon + 1), important = /[\t\n\r ]*![\t\n\r ]*important[\t\n\r ]*$/i.exec(value);
    assign(name, important ? value.slice(0, important.index) : value, important !== null, true);
  }
  return Object.freeze(result);
}

// ../../../../../../projects/tockteam/node_modules/.pnpm/fast-xml-parser@5.7.0/node_modules/fast-xml-parser/src/util.js
var nameStartChar = ":A-Za-z_\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD";
var nameChar = nameStartChar + "\\-.\\d\\u00B7\\u0300-\\u036F\\u203F-\\u2040";
var nameRegexp = "[" + nameStartChar + "][" + nameChar + "]*";
var regexName = new RegExp("^" + nameRegexp + "$");
function getAllMatches(string, regex) {
  const matches = [];
  let match = regex.exec(string);
  while (match) {
    const allmatches = [];
    allmatches.startIndex = regex.lastIndex - match[0].length;
    const len = match.length;
    for (let index = 0; index < len; index++) {
      allmatches.push(match[index]);
    }
    matches.push(allmatches);
    match = regex.exec(string);
  }
  return matches;
}
var isName = function(string) {
  const match = regexName.exec(string);
  return !(match === null || typeof match === "undefined");
};
function isExist(v) {
  return typeof v !== "undefined";
}
var DANGEROUS_PROPERTY_NAMES = [
  // '__proto__',
  // 'constructor',
  // 'prototype',
  "hasOwnProperty",
  "toString",
  "valueOf",
  "__defineGetter__",
  "__defineSetter__",
  "__lookupGetter__",
  "__lookupSetter__"
];
var criticalProperties = ["__proto__", "constructor", "prototype"];

// ../../../../../../projects/tockteam/node_modules/.pnpm/fast-xml-parser@5.7.0/node_modules/fast-xml-parser/src/validator.js
var defaultOptions = {
  allowBooleanAttributes: false,
  //A tag can have attributes without any value
  unpairedTags: []
};
function validate(xmlData, options) {
  options = Object.assign({}, defaultOptions, options);
  const tags2 = [];
  let tagFound = false;
  let reachedRoot = false;
  if (xmlData[0] === "\uFEFF") {
    xmlData = xmlData.substr(1);
  }
  for (let i = 0; i < xmlData.length; i++) {
    if (xmlData[i] === "<" && xmlData[i + 1] === "?") {
      i += 2;
      i = readPI(xmlData, i);
      if (i.err) return i;
    } else if (xmlData[i] === "<") {
      let tagStartPos = i;
      i++;
      if (xmlData[i] === "!") {
        i = readCommentAndCDATA(xmlData, i);
        continue;
      } else {
        let closingTag = false;
        if (xmlData[i] === "/") {
          closingTag = true;
          i++;
        }
        let tagName = "";
        for (; i < xmlData.length && xmlData[i] !== ">" && xmlData[i] !== " " && xmlData[i] !== "	" && xmlData[i] !== "\n" && xmlData[i] !== "\r"; i++) {
          tagName += xmlData[i];
        }
        tagName = tagName.trim();
        if (tagName[tagName.length - 1] === "/") {
          tagName = tagName.substring(0, tagName.length - 1);
          i--;
        }
        if (!validateTagName(tagName)) {
          let msg;
          if (tagName.trim().length === 0) {
            msg = "Invalid space after '<'.";
          } else {
            msg = "Tag '" + tagName + "' is an invalid name.";
          }
          return getErrorObject("InvalidTag", msg, getLineNumberForPosition(xmlData, i));
        }
        const result = readAttributeStr(xmlData, i);
        if (result === false) {
          return getErrorObject("InvalidAttr", "Attributes for '" + tagName + "' have open quote.", getLineNumberForPosition(xmlData, i));
        }
        let attrStr = result.value;
        i = result.index;
        if (attrStr[attrStr.length - 1] === "/") {
          const attrStrStart = i - attrStr.length;
          attrStr = attrStr.substring(0, attrStr.length - 1);
          const isValid = validateAttributeString(attrStr, options);
          if (isValid === true) {
            tagFound = true;
          } else {
            return getErrorObject(isValid.err.code, isValid.err.msg, getLineNumberForPosition(xmlData, attrStrStart + isValid.err.line));
          }
        } else if (closingTag) {
          if (!result.tagClosed) {
            return getErrorObject("InvalidTag", "Closing tag '" + tagName + "' doesn't have proper closing.", getLineNumberForPosition(xmlData, i));
          } else if (attrStr.trim().length > 0) {
            return getErrorObject("InvalidTag", "Closing tag '" + tagName + "' can't have attributes or invalid starting.", getLineNumberForPosition(xmlData, tagStartPos));
          } else if (tags2.length === 0) {
            return getErrorObject("InvalidTag", "Closing tag '" + tagName + "' has not been opened.", getLineNumberForPosition(xmlData, tagStartPos));
          } else {
            const otg = tags2.pop();
            if (tagName !== otg.tagName) {
              let openPos = getLineNumberForPosition(xmlData, otg.tagStartPos);
              return getErrorObject(
                "InvalidTag",
                "Expected closing tag '" + otg.tagName + "' (opened in line " + openPos.line + ", col " + openPos.col + ") instead of closing tag '" + tagName + "'.",
                getLineNumberForPosition(xmlData, tagStartPos)
              );
            }
            if (tags2.length == 0) {
              reachedRoot = true;
            }
          }
        } else {
          const isValid = validateAttributeString(attrStr, options);
          if (isValid !== true) {
            return getErrorObject(isValid.err.code, isValid.err.msg, getLineNumberForPosition(xmlData, i - attrStr.length + isValid.err.line));
          }
          if (reachedRoot === true) {
            return getErrorObject("InvalidXml", "Multiple possible root nodes found.", getLineNumberForPosition(xmlData, i));
          } else if (options.unpairedTags.indexOf(tagName) !== -1) {
          } else {
            tags2.push({ tagName, tagStartPos });
          }
          tagFound = true;
        }
        for (i++; i < xmlData.length; i++) {
          if (xmlData[i] === "<") {
            if (xmlData[i + 1] === "!") {
              i++;
              i = readCommentAndCDATA(xmlData, i);
              continue;
            } else if (xmlData[i + 1] === "?") {
              i = readPI(xmlData, ++i);
              if (i.err) return i;
            } else {
              break;
            }
          } else if (xmlData[i] === "&") {
            const afterAmp = validateAmpersand(xmlData, i);
            if (afterAmp == -1)
              return getErrorObject("InvalidChar", "char '&' is not expected.", getLineNumberForPosition(xmlData, i));
            i = afterAmp;
          } else {
            if (reachedRoot === true && !isWhiteSpace(xmlData[i])) {
              return getErrorObject("InvalidXml", "Extra text at the end", getLineNumberForPosition(xmlData, i));
            }
          }
        }
        if (xmlData[i] === "<") {
          i--;
        }
      }
    } else {
      if (isWhiteSpace(xmlData[i])) {
        continue;
      }
      return getErrorObject("InvalidChar", "char '" + xmlData[i] + "' is not expected.", getLineNumberForPosition(xmlData, i));
    }
  }
  if (!tagFound) {
    return getErrorObject("InvalidXml", "Start tag expected.", 1);
  } else if (tags2.length == 1) {
    return getErrorObject("InvalidTag", "Unclosed tag '" + tags2[0].tagName + "'.", getLineNumberForPosition(xmlData, tags2[0].tagStartPos));
  } else if (tags2.length > 0) {
    return getErrorObject("InvalidXml", "Invalid '" + JSON.stringify(tags2.map((t) => t.tagName), null, 4).replace(/\r?\n/g, "") + "' found.", { line: 1, col: 1 });
  }
  return true;
}
function isWhiteSpace(char) {
  return char === " " || char === "	" || char === "\n" || char === "\r";
}
function readPI(xmlData, i) {
  const start = i;
  for (; i < xmlData.length; i++) {
    if (xmlData[i] == "?" || xmlData[i] == " ") {
      const tagname = xmlData.substr(start, i - start);
      if (i > 5 && tagname === "xml") {
        return getErrorObject("InvalidXml", "XML declaration allowed only at the start of the document.", getLineNumberForPosition(xmlData, i));
      } else if (xmlData[i] == "?" && xmlData[i + 1] == ">") {
        i++;
        break;
      } else {
        continue;
      }
    }
  }
  return i;
}
function readCommentAndCDATA(xmlData, i) {
  if (xmlData.length > i + 5 && xmlData[i + 1] === "-" && xmlData[i + 2] === "-") {
    for (i += 3; i < xmlData.length; i++) {
      if (xmlData[i] === "-" && xmlData[i + 1] === "-" && xmlData[i + 2] === ">") {
        i += 2;
        break;
      }
    }
  } else if (xmlData.length > i + 8 && xmlData[i + 1] === "D" && xmlData[i + 2] === "O" && xmlData[i + 3] === "C" && xmlData[i + 4] === "T" && xmlData[i + 5] === "Y" && xmlData[i + 6] === "P" && xmlData[i + 7] === "E") {
    let angleBracketsCount = 1;
    for (i += 8; i < xmlData.length; i++) {
      if (xmlData[i] === "<") {
        angleBracketsCount++;
      } else if (xmlData[i] === ">") {
        angleBracketsCount--;
        if (angleBracketsCount === 0) {
          break;
        }
      }
    }
  } else if (xmlData.length > i + 9 && xmlData[i + 1] === "[" && xmlData[i + 2] === "C" && xmlData[i + 3] === "D" && xmlData[i + 4] === "A" && xmlData[i + 5] === "T" && xmlData[i + 6] === "A" && xmlData[i + 7] === "[") {
    for (i += 8; i < xmlData.length; i++) {
      if (xmlData[i] === "]" && xmlData[i + 1] === "]" && xmlData[i + 2] === ">") {
        i += 2;
        break;
      }
    }
  }
  return i;
}
var doubleQuote = '"';
var singleQuote = "'";
function readAttributeStr(xmlData, i) {
  let attrStr = "";
  let startChar = "";
  let tagClosed = false;
  for (; i < xmlData.length; i++) {
    if (xmlData[i] === doubleQuote || xmlData[i] === singleQuote) {
      if (startChar === "") {
        startChar = xmlData[i];
      } else if (startChar !== xmlData[i]) {
      } else {
        startChar = "";
      }
    } else if (xmlData[i] === ">") {
      if (startChar === "") {
        tagClosed = true;
        break;
      }
    }
    attrStr += xmlData[i];
  }
  if (startChar !== "") {
    return false;
  }
  return {
    value: attrStr,
    index: i,
    tagClosed
  };
}
var validAttrStrRegxp = new RegExp(`(\\s*)([^\\s=]+)(\\s*=)?(\\s*(['"])(([\\s\\S])*?)\\5)?`, "g");
function validateAttributeString(attrStr, options) {
  const matches = getAllMatches(attrStr, validAttrStrRegxp);
  const attrNames = {};
  for (let i = 0; i < matches.length; i++) {
    if (matches[i][1].length === 0) {
      return getErrorObject("InvalidAttr", "Attribute '" + matches[i][2] + "' has no space in starting.", getPositionFromMatch(matches[i]));
    } else if (matches[i][3] !== void 0 && matches[i][4] === void 0) {
      return getErrorObject("InvalidAttr", "Attribute '" + matches[i][2] + "' is without value.", getPositionFromMatch(matches[i]));
    } else if (matches[i][3] === void 0 && !options.allowBooleanAttributes) {
      return getErrorObject("InvalidAttr", "boolean attribute '" + matches[i][2] + "' is not allowed.", getPositionFromMatch(matches[i]));
    }
    const attrName = matches[i][2];
    if (!validateAttrName(attrName)) {
      return getErrorObject("InvalidAttr", "Attribute '" + attrName + "' is an invalid name.", getPositionFromMatch(matches[i]));
    }
    if (!Object.prototype.hasOwnProperty.call(attrNames, attrName)) {
      attrNames[attrName] = 1;
    } else {
      return getErrorObject("InvalidAttr", "Attribute '" + attrName + "' is repeated.", getPositionFromMatch(matches[i]));
    }
  }
  return true;
}
function validateNumberAmpersand(xmlData, i) {
  let re = /\d/;
  if (xmlData[i] === "x") {
    i++;
    re = /[\da-fA-F]/;
  }
  for (; i < xmlData.length; i++) {
    if (xmlData[i] === ";")
      return i;
    if (!xmlData[i].match(re))
      break;
  }
  return -1;
}
function validateAmpersand(xmlData, i) {
  i++;
  if (xmlData[i] === ";")
    return -1;
  if (xmlData[i] === "#") {
    i++;
    return validateNumberAmpersand(xmlData, i);
  }
  let count = 0;
  for (; i < xmlData.length; i++, count++) {
    if (xmlData[i].match(/\w/) && count < 20)
      continue;
    if (xmlData[i] === ";")
      break;
    return -1;
  }
  return i;
}
function getErrorObject(code, message, lineNumber) {
  return {
    err: {
      code,
      msg: message,
      line: lineNumber.line || lineNumber,
      col: lineNumber.col
    }
  };
}
function validateAttrName(attrName) {
  return isName(attrName);
}
function validateTagName(tagname) {
  return isName(tagname);
}
function getLineNumberForPosition(xmlData, index) {
  const lines = xmlData.substring(0, index).split(/\r?\n/);
  return {
    line: lines.length,
    // column number is last line's length + 1, because column numbering starts at 1:
    col: lines[lines.length - 1].length + 1
  };
}
function getPositionFromMatch(match) {
  return match.startIndex + match[1].length;
}

// ../../../../../../projects/tockteam/node_modules/.pnpm/@nodable+entities@2.1.1/node_modules/@nodable/entities/src/entities.js
var BASIC_LATIN = {
  amp: "&",
  AMP: "&",
  lt: "<",
  LT: "<",
  gt: ">",
  GT: ">",
  quot: '"',
  QUOT: '"',
  apos: "'",
  lsquo: "\u2018",
  rsquo: "\u2019",
  ldquo: "\u201C",
  rdquo: "\u201D",
  lsquor: "\u201A",
  rsquor: "\u2019",
  ldquor: "\u201E",
  bdquo: "\u201E",
  comma: ",",
  period: ".",
  colon: ":",
  semi: ";",
  excl: "!",
  quest: "?",
  num: "#",
  dollar: "$",
  percent: "%",
  ast: "*",
  commat: "@",
  lowbar: "_",
  verbar: "|",
  vert: "|",
  sol: "/",
  bsol: "\\",
  lbrace: "{",
  rbrace: "}",
  lbrack: "[",
  rbrack: "]",
  lpar: "(",
  rpar: ")",
  nbsp: "\xA0",
  iexcl: "\xA1",
  cent: "\xA2",
  pound: "\xA3",
  curren: "\xA4",
  yen: "\xA5",
  brvbar: "\xA6",
  sect: "\xA7",
  uml: "\xA8",
  copy: "\xA9",
  COPY: "\xA9",
  ordf: "\xAA",
  laquo: "\xAB",
  not: "\xAC",
  shy: "\xAD",
  reg: "\xAE",
  REG: "\xAE",
  macr: "\xAF",
  deg: "\xB0",
  plusmn: "\xB1",
  sup2: "\xB2",
  sup3: "\xB3",
  acute: "\xB4",
  micro: "\xB5",
  para: "\xB6",
  middot: "\xB7",
  cedil: "\xB8",
  sup1: "\xB9",
  ordm: "\xBA",
  raquo: "\xBB",
  frac14: "\xBC",
  frac12: "\xBD",
  half: "\xBD",
  frac34: "\xBE",
  iquest: "\xBF",
  times: "\xD7",
  div: "\xF7",
  divide: "\xF7"
};
var LATIN_ACCENTS = {
  Agrave: "\xC0",
  agrave: "\xE0",
  Aacute: "\xC1",
  aacute: "\xE1",
  Acirc: "\xC2",
  acirc: "\xE2",
  Atilde: "\xC3",
  atilde: "\xE3",
  Auml: "\xC4",
  auml: "\xE4",
  Aring: "\xC5",
  aring: "\xE5",
  AElig: "\xC6",
  aelig: "\xE6",
  Ccedil: "\xC7",
  ccedil: "\xE7",
  Egrave: "\xC8",
  egrave: "\xE8",
  Eacute: "\xC9",
  eacute: "\xE9",
  Ecirc: "\xCA",
  ecirc: "\xEA",
  Euml: "\xCB",
  euml: "\xEB",
  Igrave: "\xCC",
  igrave: "\xEC",
  Iacute: "\xCD",
  iacute: "\xED",
  Icirc: "\xCE",
  icirc: "\xEE",
  Iuml: "\xCF",
  iuml: "\xEF",
  ETH: "\xD0",
  eth: "\xF0",
  Ntilde: "\xD1",
  ntilde: "\xF1",
  Ograve: "\xD2",
  ograve: "\xF2",
  Oacute: "\xD3",
  oacute: "\xF3",
  Ocirc: "\xD4",
  ocirc: "\xF4",
  Otilde: "\xD5",
  otilde: "\xF5",
  Ouml: "\xD6",
  ouml: "\xF6",
  Oslash: "\xD8",
  oslash: "\xF8",
  Ugrave: "\xD9",
  ugrave: "\xF9",
  Uacute: "\xDA",
  uacute: "\xFA",
  Ucirc: "\xDB",
  ucirc: "\xFB",
  Uuml: "\xDC",
  uuml: "\xFC",
  Yacute: "\xDD",
  yacute: "\xFD",
  THORN: "\xDE",
  thorn: "\xFE",
  szlig: "\xDF",
  yuml: "\xFF",
  Yuml: "\u0178"
};
var LATIN_EXTENDED = {
  Amacr: "\u0100",
  amacr: "\u0101",
  Abreve: "\u0102",
  abreve: "\u0103",
  Aogon: "\u0104",
  aogon: "\u0105",
  Cacute: "\u0106",
  cacute: "\u0107",
  Ccirc: "\u0108",
  ccirc: "\u0109",
  Cdot: "\u010A",
  cdot: "\u010B",
  Ccaron: "\u010C",
  ccaron: "\u010D",
  Dcaron: "\u010E",
  dcaron: "\u010F",
  Dstrok: "\u0110",
  dstrok: "\u0111",
  Emacr: "\u0112",
  emacr: "\u0113",
  Ecaron: "\u011A",
  ecaron: "\u011B",
  Edot: "\u0116",
  edot: "\u0117",
  Eogon: "\u0118",
  eogon: "\u0119",
  Gcirc: "\u011C",
  gcirc: "\u011D",
  Gbreve: "\u011E",
  gbreve: "\u011F",
  Gdot: "\u0120",
  gdot: "\u0121",
  Gcedil: "\u0122",
  Hcirc: "\u0124",
  hcirc: "\u0125",
  Hstrok: "\u0126",
  hstrok: "\u0127",
  Itilde: "\u0128",
  itilde: "\u0129",
  Imacr: "\u012A",
  imacr: "\u012B",
  Iogon: "\u012E",
  iogon: "\u012F",
  Idot: "\u0130",
  IJlig: "\u0132",
  ijlig: "\u0133",
  Jcirc: "\u0134",
  jcirc: "\u0135",
  Kcedil: "\u0136",
  kcedil: "\u0137",
  kgreen: "\u0138",
  Lacute: "\u0139",
  lacute: "\u013A",
  Lcedil: "\u013B",
  lcedil: "\u013C",
  Lcaron: "\u013D",
  lcaron: "\u013E",
  Lmidot: "\u013F",
  lmidot: "\u0140",
  Lstrok: "\u0141",
  lstrok: "\u0142",
  Nacute: "\u0143",
  nacute: "\u0144",
  Ncaron: "\u0147",
  ncaron: "\u0148",
  Ncedil: "\u0145",
  ncedil: "\u0146",
  ENG: "\u014A",
  eng: "\u014B",
  Omacr: "\u014C",
  omacr: "\u014D",
  Odblac: "\u0150",
  odblac: "\u0151",
  OElig: "\u0152",
  oelig: "\u0153",
  Racute: "\u0154",
  racute: "\u0155",
  Rcaron: "\u0158",
  rcaron: "\u0159",
  Rcedil: "\u0156",
  rcedil: "\u0157",
  Sacute: "\u015A",
  sacute: "\u015B",
  Scirc: "\u015C",
  scirc: "\u015D",
  Scedil: "\u015E",
  scedil: "\u015F",
  Scaron: "\u0160",
  scaron: "\u0161",
  Tcedil: "\u0162",
  tcedil: "\u0163",
  Tcaron: "\u0164",
  tcaron: "\u0165",
  Tstrok: "\u0166",
  tstrok: "\u0167",
  Utilde: "\u0168",
  utilde: "\u0169",
  Umacr: "\u016A",
  umacr: "\u016B",
  Ubreve: "\u016C",
  ubreve: "\u016D",
  Uring: "\u016E",
  uring: "\u016F",
  Udblac: "\u0170",
  udblac: "\u0171",
  Uogon: "\u0172",
  uogon: "\u0173",
  Wcirc: "\u0174",
  wcirc: "\u0175",
  Ycirc: "\u0176",
  ycirc: "\u0177",
  Zacute: "\u0179",
  zacute: "\u017A",
  Zdot: "\u017B",
  zdot: "\u017C",
  Zcaron: "\u017D",
  zcaron: "\u017E"
};
var GREEK = {
  Alpha: "\u0391",
  alpha: "\u03B1",
  Beta: "\u0392",
  beta: "\u03B2",
  Gamma: "\u0393",
  gamma: "\u03B3",
  Delta: "\u0394",
  delta: "\u03B4",
  Epsilon: "\u0395",
  epsilon: "\u03B5",
  epsiv: "\u03F5",
  varepsilon: "\u03F5",
  Zeta: "\u0396",
  zeta: "\u03B6",
  Eta: "\u0397",
  eta: "\u03B7",
  Theta: "\u0398",
  theta: "\u03B8",
  thetasym: "\u03D1",
  vartheta: "\u03D1",
  Iota: "\u0399",
  iota: "\u03B9",
  Kappa: "\u039A",
  kappa: "\u03BA",
  kappav: "\u03F0",
  varkappa: "\u03F0",
  Lambda: "\u039B",
  lambda: "\u03BB",
  Mu: "\u039C",
  mu: "\u03BC",
  Nu: "\u039D",
  nu: "\u03BD",
  Xi: "\u039E",
  xi: "\u03BE",
  Omicron: "\u039F",
  omicron: "\u03BF",
  Pi: "\u03A0",
  pi: "\u03C0",
  piv: "\u03D6",
  varpi: "\u03D6",
  Rho: "\u03A1",
  rho: "\u03C1",
  rhov: "\u03F1",
  varrho: "\u03F1",
  Sigma: "\u03A3",
  sigma: "\u03C3",
  sigmaf: "\u03C2",
  sigmav: "\u03C2",
  varsigma: "\u03C2",
  Tau: "\u03A4",
  tau: "\u03C4",
  Upsilon: "\u03A5",
  upsilon: "\u03C5",
  upsi: "\u03C5",
  Upsi: "\u03D2",
  upsih: "\u03D2",
  Phi: "\u03A6",
  phi: "\u03C6",
  phiv: "\u03D5",
  varphi: "\u03D5",
  Chi: "\u03A7",
  chi: "\u03C7",
  Psi: "\u03A8",
  psi: "\u03C8",
  Omega: "\u03A9",
  omega: "\u03C9",
  ohm: "\u03A9",
  Gammad: "\u03DC",
  gammad: "\u03DD",
  digamma: "\u03DD"
};
var CYRILLIC = {
  Afr: "\u{1D504}",
  afr: "\u{1D51E}",
  Acy: "\u0410",
  acy: "\u0430",
  Bcy: "\u0411",
  bcy: "\u0431",
  Vcy: "\u0412",
  vcy: "\u0432",
  Gcy: "\u0413",
  gcy: "\u0433",
  Dcy: "\u0414",
  dcy: "\u0434",
  IEcy: "\u0415",
  iecy: "\u0435",
  IOcy: "\u0401",
  iocy: "\u0451",
  ZHcy: "\u0416",
  zhcy: "\u0436",
  Zcy: "\u0417",
  zcy: "\u0437",
  Icy: "\u0418",
  icy: "\u0438",
  Jcy: "\u0419",
  jcy: "\u0439",
  Kcy: "\u041A",
  kcy: "\u043A",
  Lcy: "\u041B",
  lcy: "\u043B",
  Mcy: "\u041C",
  mcy: "\u043C",
  Ncy: "\u041D",
  ncy: "\u043D",
  Ocy: "\u041E",
  ocy: "\u043E",
  Pcy: "\u041F",
  pcy: "\u043F",
  Rcy: "\u0420",
  rcy: "\u0440",
  Scy: "\u0421",
  scy: "\u0441",
  Tcy: "\u0422",
  tcy: "\u0442",
  Ucy: "\u0423",
  ucy: "\u0443",
  Fcy: "\u0424",
  fcy: "\u0444",
  KHcy: "\u0425",
  khcy: "\u0445",
  TScy: "\u0426",
  tscy: "\u0446",
  CHcy: "\u0427",
  chcy: "\u0447",
  SHcy: "\u0428",
  shcy: "\u0448",
  SHCHcy: "\u0429",
  shchcy: "\u0449",
  HARDcy: "\u042A",
  hardcy: "\u044A",
  Ycy: "\u042B",
  ycy: "\u044B",
  SOFTcy: "\u042C",
  softcy: "\u044C",
  Ecy: "\u042D",
  ecy: "\u044D",
  YUcy: "\u042E",
  yucy: "\u044E",
  YAcy: "\u042F",
  yacy: "\u044F",
  DJcy: "\u0402",
  djcy: "\u0452",
  GJcy: "\u0403",
  gjcy: "\u0453",
  Jukcy: "\u0404",
  jukcy: "\u0454",
  DScy: "\u0405",
  dscy: "\u0455",
  Iukcy: "\u0406",
  iukcy: "\u0456",
  YIcy: "\u0407",
  yicy: "\u0457",
  Jsercy: "\u0408",
  jsercy: "\u0458",
  LJcy: "\u0409",
  ljcy: "\u0459",
  NJcy: "\u040A",
  njcy: "\u045A",
  TSHcy: "\u040B",
  tshcy: "\u045B",
  KJcy: "\u040C",
  kjcy: "\u045C",
  Ubrcy: "\u040E",
  ubrcy: "\u045E",
  DZcy: "\u040F",
  dzcy: "\u045F"
};
var MATH = {
  plus: "+",
  pm: "\xB1",
  times: "\xD7",
  div: "\xF7",
  divide: "\xF7",
  sdot: "\u22C5",
  star: "\u2606",
  starf: "\u2605",
  bigstar: "\u2605",
  lowast: "\u2217",
  ast: "*",
  midast: "*",
  compfn: "\u2218",
  smallcircle: "\u2218",
  bullet: "\u2022",
  bull: "\u2022",
  nbsp: "\xA0",
  hellip: "\u2026",
  mldr: "\u2026",
  prime: "\u2032",
  Prime: "\u2033",
  tprime: "\u2034",
  bprime: "\u2035",
  backprime: "\u2035",
  minus: "\u2212",
  minusd: "\u2238",
  dotminus: "\u2238",
  plusdo: "\u2214",
  dotplus: "\u2214",
  plusmn: "\xB1",
  minusplus: "\u2213",
  mnplus: "\u2213",
  mp: "\u2213",
  setminus: "\u2216",
  smallsetminus: "\u2216",
  Backslash: "\u2216",
  setmn: "\u2216",
  ssetmn: "\u2216",
  lowbar: "_",
  verbar: "|",
  vert: "|",
  VerticalLine: "|",
  colon: ":",
  Colon: "\u2237",
  Proportion: "\u2237",
  ratio: "\u2236",
  equals: "=",
  ne: "\u2260",
  nequiv: "\u2262",
  equiv: "\u2261",
  Congruent: "\u2261",
  sim: "\u223C",
  thicksim: "\u223C",
  thksim: "\u223C",
  sime: "\u2243",
  simeq: "\u2243",
  TildeEqual: "\u2243",
  asymp: "\u2248",
  approx: "\u2248",
  thickapprox: "\u2248",
  thkap: "\u2248",
  TildeTilde: "\u2248",
  ncong: "\u2247",
  cong: "\u2245",
  TildeFullEqual: "\u2245",
  asympeq: "\u224D",
  CupCap: "\u224D",
  bump: "\u224E",
  Bumpeq: "\u224E",
  HumpDownHump: "\u224E",
  bumpe: "\u224F",
  bumpeq: "\u224F",
  HumpEqual: "\u224F",
  le: "\u2264",
  LessEqual: "\u2264",
  ge: "\u2265",
  GreaterEqual: "\u2265",
  lesseqgtr: "\u22DA",
  lesseqqgtr: "\u2A8B",
  greater: ">",
  less: "<"
};
var MATH_ADVANCED = {
  alefsym: "\u2135",
  aleph: "\u2135",
  beth: "\u2136",
  gimel: "\u2137",
  daleth: "\u2138",
  forall: "\u2200",
  ForAll: "\u2200",
  part: "\u2202",
  PartialD: "\u2202",
  exist: "\u2203",
  Exists: "\u2203",
  nexist: "\u2204",
  nexists: "\u2204",
  empty: "\u2205",
  emptyset: "\u2205",
  emptyv: "\u2205",
  varnothing: "\u2205",
  nabla: "\u2207",
  Del: "\u2207",
  isin: "\u2208",
  isinv: "\u2208",
  in: "\u2208",
  Element: "\u2208",
  notin: "\u2209",
  notinva: "\u2209",
  ni: "\u220B",
  niv: "\u220B",
  SuchThat: "\u220B",
  ReverseElement: "\u220B",
  notni: "\u220C",
  notniva: "\u220C",
  prod: "\u220F",
  Product: "\u220F",
  coprod: "\u2210",
  Coproduct: "\u2210",
  sum: "\u2211",
  Sum: "\u2211",
  minus: "\u2212",
  mp: "\u2213",
  plusdo: "\u2214",
  dotplus: "\u2214",
  setminus: "\u2216",
  lowast: "\u2217",
  radic: "\u221A",
  Sqrt: "\u221A",
  prop: "\u221D",
  propto: "\u221D",
  Proportional: "\u221D",
  varpropto: "\u221D",
  infin: "\u221E",
  infintie: "\u29DD",
  ang: "\u2220",
  angle: "\u2220",
  angmsd: "\u2221",
  measuredangle: "\u2221",
  angsph: "\u2222",
  mid: "\u2223",
  VerticalBar: "\u2223",
  nmid: "\u2224",
  nsmid: "\u2224",
  npar: "\u2226",
  parallel: "\u2225",
  spar: "\u2225",
  nparallel: "\u2226",
  nspar: "\u2226",
  and: "\u2227",
  wedge: "\u2227",
  or: "\u2228",
  vee: "\u2228",
  cap: "\u2229",
  cup: "\u222A",
  int: "\u222B",
  Integral: "\u222B",
  conint: "\u222E",
  ContourIntegral: "\u222E",
  Conint: "\u222F",
  DoubleContourIntegral: "\u222F",
  Cconint: "\u2230",
  there4: "\u2234",
  therefore: "\u2234",
  Therefore: "\u2234",
  becaus: "\u2235",
  because: "\u2235",
  Because: "\u2235",
  ratio: "\u2236",
  Proportion: "\u2237",
  minusd: "\u2238",
  dotminus: "\u2238",
  mDDot: "\u223A",
  homtht: "\u223B",
  sim: "\u223C",
  bsimg: "\u223D",
  backsim: "\u223D",
  ac: "\u223E",
  mstpos: "\u223E",
  acd: "\u223F",
  VerticalTilde: "\u2240",
  wr: "\u2240",
  wreath: "\u2240",
  nsime: "\u2244",
  nsimeq: "\u2244",
  ncong: "\u2247",
  simne: "\u2246",
  ncongdot: "\u2A6D\u0338",
  ngsim: "\u2275",
  nsim: "\u2241",
  napprox: "\u2249",
  nap: "\u2249",
  ngeq: "\u2271",
  nge: "\u2271",
  nleq: "\u2270",
  nle: "\u2270",
  ngtr: "\u226F",
  ngt: "\u226F",
  nless: "\u226E",
  nlt: "\u226E",
  nprec: "\u2280",
  npr: "\u2280",
  nsucc: "\u2281",
  nsc: "\u2281"
};
var ARROWS = {
  larr: "\u2190",
  leftarrow: "\u2190",
  LeftArrow: "\u2190",
  uarr: "\u2191",
  uparrow: "\u2191",
  UpArrow: "\u2191",
  rarr: "\u2192",
  rightarrow: "\u2192",
  RightArrow: "\u2192",
  darr: "\u2193",
  downarrow: "\u2193",
  DownArrow: "\u2193",
  harr: "\u2194",
  leftrightarrow: "\u2194",
  LeftRightArrow: "\u2194",
  varr: "\u2195",
  updownarrow: "\u2195",
  UpDownArrow: "\u2195",
  nwarr: "\u2196",
  nwarrow: "\u2196",
  UpperLeftArrow: "\u2196",
  nearr: "\u2197",
  nearrow: "\u2197",
  UpperRightArrow: "\u2197",
  searr: "\u2198",
  searrow: "\u2198",
  LowerRightArrow: "\u2198",
  swarr: "\u2199",
  swarrow: "\u2199",
  LowerLeftArrow: "\u2199",
  lArr: "\u21D0",
  Leftarrow: "\u21D0",
  uArr: "\u21D1",
  Uparrow: "\u21D1",
  rArr: "\u21D2",
  Rightarrow: "\u21D2",
  dArr: "\u21D3",
  Downarrow: "\u21D3",
  hArr: "\u21D4",
  Leftrightarrow: "\u21D4",
  iff: "\u21D4",
  vArr: "\u21D5",
  Updownarrow: "\u21D5",
  lAarr: "\u21DA",
  Lleftarrow: "\u21DA",
  rAarr: "\u21DB",
  Rrightarrow: "\u21DB",
  lrarr: "\u21C6",
  leftrightarrows: "\u21C6",
  rlarr: "\u21C4",
  rightleftarrows: "\u21C4",
  lrhar: "\u21CB",
  leftrightharpoons: "\u21CB",
  ReverseEquilibrium: "\u21CB",
  rlhar: "\u21CC",
  rightleftharpoons: "\u21CC",
  Equilibrium: "\u21CC",
  udarr: "\u21C5",
  UpArrowDownArrow: "\u21C5",
  duarr: "\u21F5",
  DownArrowUpArrow: "\u21F5",
  llarr: "\u21C7",
  leftleftarrows: "\u21C7",
  rrarr: "\u21C9",
  rightrightarrows: "\u21C9",
  ddarr: "\u21CA",
  downdownarrows: "\u21CA",
  har: "\u21BD",
  lhard: "\u21BD",
  leftharpoondown: "\u21BD",
  lharu: "\u21BC",
  leftharpoonup: "\u21BC",
  rhard: "\u21C1",
  rightharpoondown: "\u21C1",
  rharu: "\u21C0",
  rightharpoonup: "\u21C0",
  lsh: "\u21B0",
  Lsh: "\u21B0",
  rsh: "\u21B1",
  Rsh: "\u21B1",
  ldsh: "\u21B2",
  rdsh: "\u21B3",
  hookleftarrow: "\u21A9",
  hookrightarrow: "\u21AA",
  mapstoleft: "\u21A4",
  mapstoup: "\u21A5",
  map: "\u21A6",
  mapsto: "\u21A6",
  mapstodown: "\u21A7",
  crarr: "\u21B5",
  nleftarrow: "\u219A",
  nleftrightarrow: "\u21AE",
  nrightarrow: "\u219B",
  nrarr: "\u219B",
  larrtl: "\u21A2",
  rarrtl: "\u21A3",
  leftarrowtail: "\u21A2",
  rightarrowtail: "\u21A3",
  twoheadleftarrow: "\u219E",
  twoheadrightarrow: "\u21A0",
  Larr: "\u219E",
  Rarr: "\u21A0",
  larrhk: "\u21A9",
  rarrhk: "\u21AA",
  larrlp: "\u21AB",
  looparrowleft: "\u21AB",
  rarrlp: "\u21AC",
  looparrowright: "\u21AC",
  harrw: "\u21AD",
  leftrightsquigarrow: "\u21AD",
  nrarrw: "\u219D\u0338",
  rarrw: "\u219D",
  rightsquigarrow: "\u219D",
  larrbfs: "\u291F",
  rarrbfs: "\u2920",
  nvHarr: "\u2904",
  nvlArr: "\u2902",
  nvrArr: "\u2903",
  larrfs: "\u291D",
  rarrfs: "\u291E",
  Map: "\u2905",
  larrsim: "\u2973",
  rarrsim: "\u2974",
  harrcir: "\u2948",
  Uarrocir: "\u2949",
  lurdshar: "\u294A",
  ldrdhar: "\u2967",
  ldrushar: "\u294B",
  rdldhar: "\u2969",
  lrhard: "\u296D",
  uharr: "\u21BE",
  uharl: "\u21BF",
  dharr: "\u21C2",
  dharl: "\u21C3",
  Uarr: "\u219F",
  Darr: "\u21A1",
  zigrarr: "\u21DD",
  nwArr: "\u21D6",
  neArr: "\u21D7",
  seArr: "\u21D8",
  swArr: "\u21D9",
  nharr: "\u21AE",
  nhArr: "\u21CE",
  nlarr: "\u219A",
  nlArr: "\u21CD",
  nrArr: "\u21CF",
  larrb: "\u21E4",
  LeftArrowBar: "\u21E4",
  rarrb: "\u21E5",
  RightArrowBar: "\u21E5"
};
var SHAPES = {
  square: "\u25A1",
  Square: "\u25A1",
  squ: "\u25A1",
  squf: "\u25AA",
  squarf: "\u25AA",
  blacksquar: "\u25AA",
  blacksquare: "\u25AA",
  FilledVerySmallSquare: "\u25AA",
  blk34: "\u2593",
  blk12: "\u2592",
  blk14: "\u2591",
  block: "\u2588",
  srect: "\u25AD",
  rect: "\u25AD",
  sdot: "\u22C5",
  sdotb: "\u22A1",
  dotsquare: "\u22A1",
  triangle: "\u25B5",
  tri: "\u25B5",
  trine: "\u25B5",
  utri: "\u25B5",
  triangledown: "\u25BF",
  dtri: "\u25BF",
  tridown: "\u25BF",
  triangleleft: "\u25C3",
  ltri: "\u25C3",
  triangleright: "\u25B9",
  rtri: "\u25B9",
  blacktriangle: "\u25B4",
  utrif: "\u25B4",
  blacktriangledown: "\u25BE",
  dtrif: "\u25BE",
  blacktriangleleft: "\u25C2",
  ltrif: "\u25C2",
  blacktriangleright: "\u25B8",
  rtrif: "\u25B8",
  loz: "\u25CA",
  lozenge: "\u25CA",
  blacklozenge: "\u29EB",
  lozf: "\u29EB",
  bigcirc: "\u25EF",
  xcirc: "\u25EF",
  circ: "\u02C6",
  Circle: "\u25CB",
  cir: "\u25CB",
  o: "\u25CB",
  bullet: "\u2022",
  bull: "\u2022",
  hellip: "\u2026",
  mldr: "\u2026",
  nldr: "\u2025",
  boxh: "\u2500",
  HorizontalLine: "\u2500",
  boxv: "\u2502",
  boxdr: "\u250C",
  boxdl: "\u2510",
  boxur: "\u2514",
  boxul: "\u2518",
  boxvr: "\u251C",
  boxvl: "\u2524",
  boxhd: "\u252C",
  boxhu: "\u2534",
  boxvh: "\u253C",
  boxH: "\u2550",
  boxV: "\u2551",
  boxdR: "\u2552",
  boxDr: "\u2553",
  boxDR: "\u2554",
  boxDl: "\u2555",
  boxdL: "\u2556",
  boxDL: "\u2557",
  boxuR: "\u2558",
  boxUr: "\u2559",
  boxUR: "\u255A",
  boxUl: "\u255C",
  boxuL: "\u255B",
  boxUL: "\u255D",
  boxvR: "\u255E",
  boxVr: "\u255F",
  boxVR: "\u2560",
  boxVl: "\u2562",
  boxvL: "\u2561",
  boxVL: "\u2563",
  boxHd: "\u2564",
  boxhD: "\u2565",
  boxHD: "\u2566",
  boxHu: "\u2567",
  boxhU: "\u2568",
  boxHU: "\u2569",
  boxvH: "\u256A",
  boxVh: "\u256B",
  boxVH: "\u256C"
};
var PUNCTUATION = {
  excl: "!",
  iexcl: "\xA1",
  brvbar: "\xA6",
  sect: "\xA7",
  uml: "\xA8",
  copy: "\xA9",
  ordf: "\xAA",
  laquo: "\xAB",
  not: "\xAC",
  shy: "\xAD",
  reg: "\xAE",
  macr: "\xAF",
  deg: "\xB0",
  plusmn: "\xB1",
  sup2: "\xB2",
  sup3: "\xB3",
  acute: "\xB4",
  micro: "\xB5",
  para: "\xB6",
  middot: "\xB7",
  cedil: "\xB8",
  sup1: "\xB9",
  ordm: "\xBA",
  raquo: "\xBB",
  frac14: "\xBC",
  frac12: "\xBD",
  frac34: "\xBE",
  iquest: "\xBF",
  nbsp: "\xA0",
  comma: ",",
  period: ".",
  colon: ":",
  semi: ";",
  vert: "|",
  Verbar: "\u2016",
  verbar: "|",
  dblac: "\u02DD",
  circ: "\u02C6",
  caron: "\u02C7",
  breve: "\u02D8",
  dot: "\u02D9",
  ring: "\u02DA",
  ogon: "\u02DB",
  tilde: "\u02DC",
  DiacriticalGrave: "`",
  DiacriticalAcute: "\xB4",
  DiacriticalTilde: "\u02DC",
  DiacriticalDot: "\u02D9",
  DiacriticalDoubleAcute: "\u02DD",
  grave: "`"
};
var CURRENCY = {
  cent: "\xA2",
  pound: "\xA3",
  curren: "\xA4",
  yen: "\xA5",
  euro: "\u20AC",
  dollar: "$",
  fnof: "\u0192",
  inr: "\u20B9",
  af: "\u060B",
  birr: "\u1265\u122D",
  peso: "\u20B1",
  rub: "\u20BD",
  won: "\u20A9",
  yuan: "\xA5",
  cedil: "\xB8"
};
var FRACTIONS = {
  frac12: "\xBD",
  half: "\xBD",
  frac13: "\u2153",
  frac14: "\xBC",
  frac15: "\u2155",
  frac16: "\u2159",
  frac18: "\u215B",
  frac23: "\u2154",
  frac25: "\u2156",
  frac34: "\xBE",
  frac35: "\u2157",
  frac38: "\u215C",
  frac45: "\u2158",
  frac56: "\u215A",
  frac58: "\u215D",
  frac78: "\u215E",
  frasl: "\u2044"
};
var MISC_SYMBOLS = {
  trade: "\u2122",
  TRADE: "\u2122",
  telrec: "\u2315",
  target: "\u2316",
  ulcorn: "\u231C",
  ulcorner: "\u231C",
  urcorn: "\u231D",
  urcorner: "\u231D",
  dlcorn: "\u231E",
  llcorner: "\u231E",
  drcorn: "\u231F",
  lrcorner: "\u231F",
  intercal: "\u22BA",
  intcal: "\u22BA",
  oplus: "\u2295",
  CirclePlus: "\u2295",
  ominus: "\u2296",
  CircleMinus: "\u2296",
  otimes: "\u2297",
  CircleTimes: "\u2297",
  osol: "\u2298",
  odot: "\u2299",
  CircleDot: "\u2299",
  oast: "\u229B",
  circledast: "\u229B",
  odash: "\u229D",
  circleddash: "\u229D",
  ocirc: "\u229A",
  circledcirc: "\u229A",
  boxplus: "\u229E",
  plusb: "\u229E",
  boxminus: "\u229F",
  minusb: "\u229F",
  boxtimes: "\u22A0",
  timesb: "\u22A0",
  boxdot: "\u22A1",
  sdotb: "\u22A1",
  veebar: "\u22BB",
  vee: "\u2228",
  barvee: "\u22BD",
  and: "\u2227",
  wedge: "\u2227",
  Cap: "\u22D2",
  Cup: "\u22D3",
  Fork: "\u22D4",
  pitchfork: "\u22D4",
  epar: "\u22D5",
  ltlarr: "\u2976",
  nvap: "\u224D\u20D2",
  nvsim: "\u223C\u20D2",
  nvge: "\u2265\u20D2",
  nvle: "\u2264\u20D2",
  nvlt: "<\u20D2",
  nvgt: ">\u20D2",
  nvltrie: "\u22B4\u20D2",
  nvrtrie: "\u22B5\u20D2",
  Vdash: "\u22A9",
  dashv: "\u22A3",
  vDash: "\u22A8",
  Vvdash: "\u22AA",
  nvdash: "\u22AC",
  nvDash: "\u22AD",
  nVdash: "\u22AE",
  nVDash: "\u22AF"
};
var ALL_ENTITIES = {
  ...BASIC_LATIN,
  ...LATIN_ACCENTS,
  ...LATIN_EXTENDED,
  ...GREEK,
  ...CYRILLIC,
  ...MATH,
  ...MATH_ADVANCED,
  ...ARROWS,
  ...SHAPES,
  ...PUNCTUATION,
  ...CURRENCY,
  ...FRACTIONS,
  ...MISC_SYMBOLS
};
var XML = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  quot: '"'
};
var COMMON_HTML = {
  nbsp: "\xA0",
  copy: "\xA9",
  reg: "\xAE",
  trade: "\u2122",
  mdash: "\u2014",
  ndash: "\u2013",
  hellip: "\u2026",
  laquo: "\xAB",
  raquo: "\xBB",
  lsquo: "\u2018",
  rsquo: "\u2019",
  ldquo: "\u201C",
  rdquo: "\u201D",
  bull: "\u2022",
  para: "\xB6",
  sect: "\xA7",
  deg: "\xB0",
  frac12: "\xBD",
  frac14: "\xBC",
  frac34: "\xBE"
};

// ../../../../../../projects/tockteam/node_modules/.pnpm/@nodable+entities@2.1.1/node_modules/@nodable/entities/src/EntityDecoder.js
var SPECIAL_CHARS = new Set("!?\\\\/[]$%{}^&*()<>|+");
function validateEntityName(name) {
  if (name[0] === "#") {
    throw new Error(`[EntityReplacer] Invalid character '#' in entity name: "${name}"`);
  }
  for (const ch of name) {
    if (SPECIAL_CHARS.has(ch)) {
      throw new Error(`[EntityReplacer] Invalid character '${ch}' in entity name: "${name}"`);
    }
  }
  return name;
}
function mergeEntityMaps(...maps) {
  const out = /* @__PURE__ */ Object.create(null);
  for (const map of maps) {
    if (!map) continue;
    for (const key of Object.keys(map)) {
      const raw = map[key];
      if (typeof raw === "string") {
        out[key] = raw;
      } else if (raw && typeof raw === "object" && raw.val !== void 0) {
        const val = raw.val;
        if (typeof val === "string") {
          out[key] = val;
        }
      }
    }
  }
  return out;
}
var LIMIT_TIER_EXTERNAL = "external";
var LIMIT_TIER_BASE = "base";
var LIMIT_TIER_ALL = "all";
function parseLimitTiers(raw) {
  if (!raw || raw === LIMIT_TIER_EXTERNAL) return /* @__PURE__ */ new Set([LIMIT_TIER_EXTERNAL]);
  if (raw === LIMIT_TIER_ALL) return /* @__PURE__ */ new Set([LIMIT_TIER_ALL]);
  if (raw === LIMIT_TIER_BASE) return /* @__PURE__ */ new Set([LIMIT_TIER_BASE]);
  if (Array.isArray(raw)) return new Set(raw);
  return /* @__PURE__ */ new Set([LIMIT_TIER_EXTERNAL]);
}
var NCR_LEVEL = Object.freeze({ allow: 0, leave: 1, remove: 2, throw: 3 });
var XML10_ALLOWED_C0 = /* @__PURE__ */ new Set([9, 10, 13]);
function parseNCRConfig(ncr) {
  if (!ncr) {
    return { xmlVersion: 1, onLevel: NCR_LEVEL.allow, nullLevel: NCR_LEVEL.remove };
  }
  const xmlVersion = ncr.xmlVersion === 1.1 ? 1.1 : 1;
  const onLevel = NCR_LEVEL[ncr.onNCR] ?? NCR_LEVEL.allow;
  const nullLevel = NCR_LEVEL[ncr.nullNCR] ?? NCR_LEVEL.remove;
  const clampedNull = Math.max(nullLevel, NCR_LEVEL.remove);
  return { xmlVersion, onLevel, nullLevel: clampedNull };
}
var EntityDecoder = class {
  /**
   * @param {object} [options]
   * @param {object|null}  [options.namedEntities]        — extra named entities merged into base map
   * @param {object}  [options.limit]                 — security limits
   * @param {number}       [options.limit.maxTotalExpansions=0]  — 0 = unlimited
   * @param {number}       [options.limit.maxExpandedLength=0]   — 0 = unlimited
   * @param {'external'|'base'|'all'|string[]} [options.limit.applyLimitsTo='external']
   *   Which entity tiers count against the security limits:
   *   - 'external' (default) — only input/runtime + persistent external entities
   *   - 'base'               — only DEFAULT_XML_ENTITIES + namedEntities
   *   - 'all'                — every entity regardless of tier
   *   - string[]             — explicit combination, e.g. ['external', 'base']
   * @param {((resolved: string, original: string) => string)|null} [options.postCheck=null]
   * @param {string[]} [options.remove=[]] — entity names (e.g. ['nbsp', '#13']) to delete (replace with empty string)
   * @param {string[]} [options.leave=[]]  — entity names to keep as literal (unchanged in output)
   * @param {object}   [options.ncr]       — Numeric Character Reference controls
   * @param {1.0|1.1}  [options.ncr.xmlVersion=1.0]
   *   XML version governing which codepoint ranges are restricted:
   *   - 1.0 — C0 controls U+0001–U+001F (except U+0009/000A/000D) are prohibited
   *   - 1.1 — C0 controls are allowed when written as NCRs; C1 (U+007F–U+009F) decoded as-is
   * @param {'allow'|'leave'|'remove'|'throw'} [options.ncr.onNCR='allow']
   *   Base action for numeric references. Severity order: allow < leave < remove < throw.
   *   For codepoint ranges that carry a minimum level (surrogates → remove, XML 1.0 C0 → remove),
   *   the effective action is max(onNCR, rangeMinimum).
   * @param {'remove'|'throw'} [options.ncr.nullNCR='remove']
   *   Action for U+0000 (null). 'allow' and 'leave' are clamped to 'remove' since null is never safe.
   */
  constructor(options = {}) {
    this._limit = options.limit || {};
    this._maxTotalExpansions = this._limit.maxTotalExpansions || 0;
    this._maxExpandedLength = this._limit.maxExpandedLength || 0;
    this._postCheck = typeof options.postCheck === "function" ? options.postCheck : (r) => r;
    this._limitTiers = parseLimitTiers(this._limit.applyLimitsTo ?? LIMIT_TIER_EXTERNAL);
    this._numericAllowed = options.numericAllowed ?? true;
    this._baseMap = mergeEntityMaps(XML, options.namedEntities || null);
    this._externalMap = /* @__PURE__ */ Object.create(null);
    this._inputMap = /* @__PURE__ */ Object.create(null);
    this._totalExpansions = 0;
    this._expandedLength = 0;
    this._removeSet = new Set(options.remove && Array.isArray(options.remove) ? options.remove : []);
    this._leaveSet = new Set(options.leave && Array.isArray(options.leave) ? options.leave : []);
    const ncrCfg = parseNCRConfig(options.ncr);
    this._ncrXmlVersion = ncrCfg.xmlVersion;
    this._ncrOnLevel = ncrCfg.onLevel;
    this._ncrNullLevel = ncrCfg.nullLevel;
  }
  // -------------------------------------------------------------------------
  // Persistent external entity registration
  // -------------------------------------------------------------------------
  /**
   * Replace the full set of persistent external entities.
   * All keys are validated — throws on invalid characters.
   * @param {Record<string, string | { regex?: RegExp, val: string }>} map
   */
  setExternalEntities(map) {
    if (map) {
      for (const key of Object.keys(map)) {
        validateEntityName(key);
      }
    }
    this._externalMap = mergeEntityMaps(map);
  }
  /**
   * Add a single persistent external entity.
   * @param {string} key
   * @param {string} value
   */
  addExternalEntity(key, value) {
    validateEntityName(key);
    if (typeof value === "string" && value.indexOf("&") === -1) {
      this._externalMap[key] = value;
    }
  }
  // -------------------------------------------------------------------------
  // Input / runtime entity registration (per document)
  // -------------------------------------------------------------------------
  /**
   * Inject DOCTYPE entities for the current document.
   * Also resets per-document expansion counters.
   * @param {Record<string, string | { regx?: RegExp, regex?: RegExp, val: string }>} map
   */
  addInputEntities(map) {
    this._totalExpansions = 0;
    this._expandedLength = 0;
    this._inputMap = mergeEntityMaps(map);
  }
  // -------------------------------------------------------------------------
  // Per-document reset
  // -------------------------------------------------------------------------
  /**
   * Wipe input/runtime entities and reset counters.
   * Call this before processing each new document.
   * @returns {this}
   */
  reset() {
    this._inputMap = /* @__PURE__ */ Object.create(null);
    this._totalExpansions = 0;
    this._expandedLength = 0;
    return this;
  }
  // -------------------------------------------------------------------------
  // XML version (can be set after construction, e.g. once parser reads <?xml?>)
  // -------------------------------------------------------------------------
  /**
   * Update the XML version used for NCR classification.
   * Call this as soon as the document's `<?xml version="...">` declaration is parsed.
   * @param {1.0|1.1|number} version
   */
  setXmlVersion(version) {
    this._ncrXmlVersion = version === 1.1 ? 1.1 : 1;
  }
  // -------------------------------------------------------------------------
  // Primary API
  // -------------------------------------------------------------------------
  /**
   * Replace all entity references in `str` in a single pass.
   *
   * @param {string} str
   * @returns {string}
   */
  decode(str) {
    if (typeof str !== "string" || str.length === 0) return str;
    if (str.indexOf("&") === -1) return str;
    const original = str;
    const chunks = [];
    const len = str.length;
    let last = 0;
    let i = 0;
    const limitExpansions = this._maxTotalExpansions > 0;
    const limitLength = this._maxExpandedLength > 0;
    const checkLimits = limitExpansions || limitLength;
    while (i < len) {
      if (str.charCodeAt(i) !== 38) {
        i++;
        continue;
      }
      let j = i + 1;
      while (j < len && str.charCodeAt(j) !== 59 && j - i <= 32) j++;
      if (j >= len || str.charCodeAt(j) !== 59) {
        i++;
        continue;
      }
      const token = str.slice(i + 1, j);
      if (token.length === 0) {
        i++;
        continue;
      }
      let replacement;
      let tier;
      if (this._removeSet.has(token)) {
        replacement = "";
        if (tier === void 0) {
          tier = LIMIT_TIER_EXTERNAL;
        }
      } else if (this._leaveSet.has(token)) {
        i++;
        continue;
      } else if (token.charCodeAt(0) === 35) {
        const ncrResult = this._resolveNCR(token);
        if (ncrResult === void 0) {
          i++;
          continue;
        }
        replacement = ncrResult;
        tier = LIMIT_TIER_BASE;
      } else {
        const resolved = this._resolveName(token);
        replacement = resolved?.value;
        tier = resolved?.tier;
      }
      if (replacement === void 0) {
        i++;
        continue;
      }
      if (i > last) chunks.push(str.slice(last, i));
      chunks.push(replacement);
      last = j + 1;
      i = last;
      if (checkLimits && this._tierCounts(tier)) {
        if (limitExpansions) {
          this._totalExpansions++;
          if (this._totalExpansions > this._maxTotalExpansions) {
            throw new Error(
              `[EntityReplacer] Entity expansion count limit exceeded: ${this._totalExpansions} > ${this._maxTotalExpansions}`
            );
          }
        }
        if (limitLength) {
          const delta = replacement.length - (token.length + 2);
          if (delta > 0) {
            this._expandedLength += delta;
            if (this._expandedLength > this._maxExpandedLength) {
              throw new Error(
                `[EntityReplacer] Expanded content length limit exceeded: ${this._expandedLength} > ${this._maxExpandedLength}`
              );
            }
          }
        }
      }
    }
    if (last < len) chunks.push(str.slice(last));
    const result = chunks.length === 0 ? str : chunks.join("");
    return this._postCheck(result, original);
  }
  // -------------------------------------------------------------------------
  // Private: limit tier check
  // -------------------------------------------------------------------------
  /**
   * Returns true if a resolved entity of the given tier should count
   * against the expansion/length limits.
   * @param {string} tier  — LIMIT_TIER_EXTERNAL | LIMIT_TIER_BASE
   * @returns {boolean}
   */
  _tierCounts(tier) {
    if (this._limitTiers.has(LIMIT_TIER_ALL)) return true;
    return this._limitTiers.has(tier);
  }
  // -------------------------------------------------------------------------
  // Private: entity resolution
  // -------------------------------------------------------------------------
  /**
   * Resolve a named entity token (without & and ;).
   * Priority: inputMap > externalMap > baseMap
   * Returns the resolved value tagged with its limit tier.
   *
   * @param {string} name
   * @returns {{ value: string, tier: string }|undefined}
   */
  _resolveName(name) {
    if (name in this._inputMap) return { value: this._inputMap[name], tier: LIMIT_TIER_EXTERNAL };
    if (name in this._externalMap) return { value: this._externalMap[name], tier: LIMIT_TIER_EXTERNAL };
    if (name in this._baseMap) return { value: this._baseMap[name], tier: LIMIT_TIER_BASE };
    return void 0;
  }
  /**
   * Classify a codepoint and return the minimum action level that must be applied.
   * Returns -1 when no minimum is imposed (normal allow path).
   *
   * Ranges checked (in priority order):
   *   1. U+0000            — null, governed by nullNCR (always ≥ remove)
   *   2. U+D800–U+DFFF     — surrogates, always prohibited (min: remove)
   *   3. U+0001–U+001F \ {0x09,0x0A,0x0D}  — XML 1.0 restricted C0 (min: remove)
   *      (skipped in XML 1.1 — C0 controls are allowed when written as NCRs)
   *
   * @param {number} cp  — codepoint
   * @returns {number}   — minimum NCR_LEVEL value, or -1 for no restriction
   */
  _classifyNCR(cp) {
    if (cp === 0) return this._ncrNullLevel;
    if (cp >= 55296 && cp <= 57343) return NCR_LEVEL.remove;
    if (this._ncrXmlVersion === 1) {
      if (cp >= 1 && cp <= 31 && !XML10_ALLOWED_C0.has(cp)) return NCR_LEVEL.remove;
    }
    return -1;
  }
  /**
   * Execute a resolved NCR action.
   *
   * @param {number} action   — NCR_LEVEL value
   * @param {string} token    — raw token (e.g. '#38') for error messages
   * @param {number} cp       — codepoint, used only for error messages
   * @returns {string|undefined}
   *   - decoded character string  → 'allow'
   *   - ''                        → 'remove'
   *   - undefined                 → 'leave' (caller must skip past '&' only)
   *   - throws Error              → 'throw'
   */
  _applyNCRAction(action, token, cp) {
    switch (action) {
      case NCR_LEVEL.allow:
        return String.fromCodePoint(cp);
      case NCR_LEVEL.remove:
        return "";
      case NCR_LEVEL.leave:
        return void 0;
      // signal: keep literal
      case NCR_LEVEL.throw:
        throw new Error(
          `[EntityDecoder] Prohibited numeric character reference &${token}; (U+${cp.toString(16).toUpperCase().padStart(4, "0")})`
        );
      default:
        return String.fromCodePoint(cp);
    }
  }
  /**
   * Full NCR resolution pipeline for a numeric token.
   *
   * Steps:
   *   1. Parse the codepoint (decimal or hex).
   *   2. Validate the raw codepoint range (NaN, <0, >0x10FFFF).
   *   3. If numericAllowed is false and no minimum restriction applies → leave as-is.
   *   4. Classify the codepoint to find the minimum required action level.
   *   5. Resolve effective action = max(onNCR, minimum).
   *   6. Apply and return.
   *
   * @param {string} token  — e.g. '#38', '#x26', '#X26'
   * @returns {string|undefined}
   *   - string (incl. '')  — replacement ('' = remove)
   *   - undefined          — leave original &token; as-is
   */
  _resolveNCR(token) {
    const second = token.charCodeAt(1);
    let cp;
    if (second === 120 || second === 88) {
      cp = parseInt(token.slice(2), 16);
    } else {
      cp = parseInt(token.slice(1), 10);
    }
    if (Number.isNaN(cp) || cp < 0 || cp > 1114111) return void 0;
    const minimum = this._classifyNCR(cp);
    if (!this._numericAllowed && minimum < NCR_LEVEL.remove) return void 0;
    const effective = minimum === -1 ? this._ncrOnLevel : Math.max(this._ncrOnLevel, minimum);
    return this._applyNCRAction(effective, token, cp);
  }
};

// ../../../../../../projects/tockteam/node_modules/.pnpm/fast-xml-parser@5.7.0/node_modules/fast-xml-parser/src/xmlparser/OptionsBuilder.js
var defaultOnDangerousProperty = (name) => {
  if (DANGEROUS_PROPERTY_NAMES.includes(name)) {
    return "__" + name;
  }
  return name;
};
var defaultOptions2 = {
  preserveOrder: false,
  attributeNamePrefix: "@_",
  attributesGroupName: false,
  textNodeName: "#text",
  ignoreAttributes: true,
  removeNSPrefix: false,
  // remove NS from tag name or attribute name if true
  allowBooleanAttributes: false,
  //a tag can have attributes without any value
  //ignoreRootElement : false,
  parseTagValue: true,
  parseAttributeValue: false,
  trimValues: true,
  //Trim string values of tag and attributes
  cdataPropName: false,
  numberParseOptions: {
    hex: true,
    leadingZeros: true,
    eNotation: true
  },
  tagValueProcessor: function(tagName, val) {
    return val;
  },
  attributeValueProcessor: function(attrName, val) {
    return val;
  },
  stopNodes: [],
  //nested tags will not be parsed even for errors
  alwaysCreateTextNode: false,
  isArray: () => false,
  commentPropName: false,
  unpairedTags: [],
  processEntities: true,
  htmlEntities: false,
  entityDecoder: null,
  ignoreDeclaration: false,
  ignorePiTags: false,
  transformTagName: false,
  transformAttributeName: false,
  updateTag: function(tagName, jPath, attrs) {
    return tagName;
  },
  // skipEmptyListItem: false
  captureMetaData: false,
  maxNestedTags: 100,
  strictReservedNames: true,
  jPath: true,
  // if true, pass jPath string to callbacks; if false, pass matcher instance
  onDangerousProperty: defaultOnDangerousProperty
};
function validatePropertyName(propertyName, optionName) {
  if (typeof propertyName !== "string") {
    return;
  }
  const normalized = propertyName.toLowerCase();
  if (DANGEROUS_PROPERTY_NAMES.some((dangerous) => normalized === dangerous.toLowerCase())) {
    throw new Error(
      `[SECURITY] Invalid ${optionName}: "${propertyName}" is a reserved JavaScript keyword that could cause prototype pollution`
    );
  }
  if (criticalProperties.some((dangerous) => normalized === dangerous.toLowerCase())) {
    throw new Error(
      `[SECURITY] Invalid ${optionName}: "${propertyName}" is a reserved JavaScript keyword that could cause prototype pollution`
    );
  }
}
function normalizeProcessEntities(value, htmlEntities) {
  if (typeof value === "boolean") {
    return {
      enabled: value,
      // true or false
      maxEntitySize: 1e4,
      maxExpansionDepth: 1e4,
      maxTotalExpansions: Infinity,
      maxExpandedLength: 1e5,
      maxEntityCount: 1e3,
      allowedTags: null,
      tagFilter: null,
      appliesTo: "all"
    };
  }
  if (typeof value === "object" && value !== null) {
    return {
      enabled: value.enabled !== false,
      maxEntitySize: Math.max(1, value.maxEntitySize ?? 1e4),
      maxExpansionDepth: Math.max(1, value.maxExpansionDepth ?? 1e4),
      maxTotalExpansions: Math.max(1, value.maxTotalExpansions ?? Infinity),
      maxExpandedLength: Math.max(1, value.maxExpandedLength ?? 1e5),
      maxEntityCount: Math.max(1, value.maxEntityCount ?? 1e3),
      allowedTags: value.allowedTags ?? null,
      tagFilter: value.tagFilter ?? null,
      appliesTo: value.appliesTo ?? "all"
    };
  }
  return normalizeProcessEntities(true);
}
var buildOptions = function(options) {
  const built = Object.assign({}, defaultOptions2, options);
  const propertyNameOptions = [
    { value: built.attributeNamePrefix, name: "attributeNamePrefix" },
    { value: built.attributesGroupName, name: "attributesGroupName" },
    { value: built.textNodeName, name: "textNodeName" },
    { value: built.cdataPropName, name: "cdataPropName" },
    { value: built.commentPropName, name: "commentPropName" }
  ];
  for (const { value, name } of propertyNameOptions) {
    if (value) {
      validatePropertyName(value, name);
    }
  }
  if (built.onDangerousProperty === null) {
    built.onDangerousProperty = defaultOnDangerousProperty;
  }
  built.processEntities = normalizeProcessEntities(built.processEntities, built.htmlEntities);
  built.unpairedTagsSet = new Set(built.unpairedTags);
  if (built.stopNodes && Array.isArray(built.stopNodes)) {
    built.stopNodes = built.stopNodes.map((node) => {
      if (typeof node === "string" && node.startsWith("*.")) {
        return ".." + node.substring(2);
      }
      return node;
    });
  }
  return built;
};

// ../../../../../../projects/tockteam/node_modules/.pnpm/fast-xml-parser@5.7.0/node_modules/fast-xml-parser/src/xmlparser/xmlNode.js
var METADATA_SYMBOL;
if (typeof Symbol !== "function") {
  METADATA_SYMBOL = "@@xmlMetadata";
} else {
  METADATA_SYMBOL = Symbol("XML Node Metadata");
}
var XmlNode = class {
  constructor(tagname) {
    this.tagname = tagname;
    this.child = [];
    this[":@"] = /* @__PURE__ */ Object.create(null);
  }
  add(key, val) {
    if (key === "__proto__") key = "#__proto__";
    this.child.push({ [key]: val });
  }
  addChild(node, startIndex) {
    if (node.tagname === "__proto__") node.tagname = "#__proto__";
    if (node[":@"] && Object.keys(node[":@"]).length > 0) {
      this.child.push({ [node.tagname]: node.child, [":@"]: node[":@"] });
    } else {
      this.child.push({ [node.tagname]: node.child });
    }
    if (startIndex !== void 0) {
      this.child[this.child.length - 1][METADATA_SYMBOL] = { startIndex };
    }
  }
  /** symbol used for metadata */
  static getMetaDataSymbol() {
    return METADATA_SYMBOL;
  }
};

// ../../../../../../projects/tockteam/node_modules/.pnpm/fast-xml-parser@5.7.0/node_modules/fast-xml-parser/src/xmlparser/DocTypeReader.js
var DocTypeReader = class {
  constructor(options) {
    this.suppressValidationErr = !options;
    this.options = options;
  }
  readDocType(xmlData, i) {
    const entities = /* @__PURE__ */ Object.create(null);
    let entityCount = 0;
    if (xmlData[i + 3] === "O" && xmlData[i + 4] === "C" && xmlData[i + 5] === "T" && xmlData[i + 6] === "Y" && xmlData[i + 7] === "P" && xmlData[i + 8] === "E") {
      i = i + 9;
      let angleBracketsCount = 1;
      let hasBody = false, comment = false;
      let exp = "";
      for (; i < xmlData.length; i++) {
        if (xmlData[i] === "<" && !comment) {
          if (hasBody && hasSeq(xmlData, "!ENTITY", i)) {
            i += 7;
            let entityName, val;
            [entityName, val, i] = this.readEntityExp(xmlData, i + 1, this.suppressValidationErr);
            if (val.indexOf("&") === -1) {
              if (this.options.enabled !== false && this.options.maxEntityCount != null && entityCount >= this.options.maxEntityCount) {
                throw new Error(
                  `Entity count (${entityCount + 1}) exceeds maximum allowed (${this.options.maxEntityCount})`
                );
              }
              entities[entityName] = val;
              entityCount++;
            }
          } else if (hasBody && hasSeq(xmlData, "!ELEMENT", i)) {
            i += 8;
            const { index } = this.readElementExp(xmlData, i + 1);
            i = index;
          } else if (hasBody && hasSeq(xmlData, "!ATTLIST", i)) {
            i += 8;
          } else if (hasBody && hasSeq(xmlData, "!NOTATION", i)) {
            i += 9;
            const { index } = this.readNotationExp(xmlData, i + 1, this.suppressValidationErr);
            i = index;
          } else if (hasSeq(xmlData, "!--", i)) comment = true;
          else throw new Error(`Invalid DOCTYPE`);
          angleBracketsCount++;
          exp = "";
        } else if (xmlData[i] === ">") {
          if (comment) {
            if (xmlData[i - 1] === "-" && xmlData[i - 2] === "-") {
              comment = false;
              angleBracketsCount--;
            }
          } else {
            angleBracketsCount--;
          }
          if (angleBracketsCount === 0) {
            break;
          }
        } else if (xmlData[i] === "[") {
          hasBody = true;
        } else {
          exp += xmlData[i];
        }
      }
      if (angleBracketsCount !== 0) {
        throw new Error(`Unclosed DOCTYPE`);
      }
    } else {
      throw new Error(`Invalid Tag instead of DOCTYPE`);
    }
    return { entities, i };
  }
  readEntityExp(xmlData, i) {
    i = skipWhitespace(xmlData, i);
    const startIndex = i;
    while (i < xmlData.length && !/\s/.test(xmlData[i]) && xmlData[i] !== '"' && xmlData[i] !== "'") {
      i++;
    }
    let entityName = xmlData.substring(startIndex, i);
    validateEntityName2(entityName);
    i = skipWhitespace(xmlData, i);
    if (!this.suppressValidationErr) {
      if (xmlData.substring(i, i + 6).toUpperCase() === "SYSTEM") {
        throw new Error("External entities are not supported");
      } else if (xmlData[i] === "%") {
        throw new Error("Parameter entities are not supported");
      }
    }
    let entityValue = "";
    [i, entityValue] = this.readIdentifierVal(xmlData, i, "entity");
    if (this.options.enabled !== false && this.options.maxEntitySize != null && entityValue.length > this.options.maxEntitySize) {
      throw new Error(
        `Entity "${entityName}" size (${entityValue.length}) exceeds maximum allowed size (${this.options.maxEntitySize})`
      );
    }
    i--;
    return [entityName, entityValue, i];
  }
  readNotationExp(xmlData, i) {
    i = skipWhitespace(xmlData, i);
    const startIndex = i;
    while (i < xmlData.length && !/\s/.test(xmlData[i])) {
      i++;
    }
    let notationName = xmlData.substring(startIndex, i);
    !this.suppressValidationErr && validateEntityName2(notationName);
    i = skipWhitespace(xmlData, i);
    const identifierType = xmlData.substring(i, i + 6).toUpperCase();
    if (!this.suppressValidationErr && identifierType !== "SYSTEM" && identifierType !== "PUBLIC") {
      throw new Error(`Expected SYSTEM or PUBLIC, found "${identifierType}"`);
    }
    i += identifierType.length;
    i = skipWhitespace(xmlData, i);
    let publicIdentifier = null;
    let systemIdentifier = null;
    if (identifierType === "PUBLIC") {
      [i, publicIdentifier] = this.readIdentifierVal(xmlData, i, "publicIdentifier");
      i = skipWhitespace(xmlData, i);
      if (xmlData[i] === '"' || xmlData[i] === "'") {
        [i, systemIdentifier] = this.readIdentifierVal(xmlData, i, "systemIdentifier");
      }
    } else if (identifierType === "SYSTEM") {
      [i, systemIdentifier] = this.readIdentifierVal(xmlData, i, "systemIdentifier");
      if (!this.suppressValidationErr && !systemIdentifier) {
        throw new Error("Missing mandatory system identifier for SYSTEM notation");
      }
    }
    return { notationName, publicIdentifier, systemIdentifier, index: --i };
  }
  readIdentifierVal(xmlData, i, type) {
    let identifierVal = "";
    const startChar = xmlData[i];
    if (startChar !== '"' && startChar !== "'") {
      throw new Error(`Expected quoted string, found "${startChar}"`);
    }
    i++;
    const startIndex = i;
    while (i < xmlData.length && xmlData[i] !== startChar) {
      i++;
    }
    identifierVal = xmlData.substring(startIndex, i);
    if (xmlData[i] !== startChar) {
      throw new Error(`Unterminated ${type} value`);
    }
    i++;
    return [i, identifierVal];
  }
  readElementExp(xmlData, i) {
    i = skipWhitespace(xmlData, i);
    const startIndex = i;
    while (i < xmlData.length && !/\s/.test(xmlData[i])) {
      i++;
    }
    let elementName = xmlData.substring(startIndex, i);
    if (!this.suppressValidationErr && !isName(elementName)) {
      throw new Error(`Invalid element name: "${elementName}"`);
    }
    i = skipWhitespace(xmlData, i);
    let contentModel = "";
    if (xmlData[i] === "E" && hasSeq(xmlData, "MPTY", i)) i += 4;
    else if (xmlData[i] === "A" && hasSeq(xmlData, "NY", i)) i += 2;
    else if (xmlData[i] === "(") {
      i++;
      const startIndex2 = i;
      while (i < xmlData.length && xmlData[i] !== ")") {
        i++;
      }
      contentModel = xmlData.substring(startIndex2, i);
      if (xmlData[i] !== ")") {
        throw new Error("Unterminated content model");
      }
    } else if (!this.suppressValidationErr) {
      throw new Error(`Invalid Element Expression, found "${xmlData[i]}"`);
    }
    return {
      elementName,
      contentModel: contentModel.trim(),
      index: i
    };
  }
  readAttlistExp(xmlData, i) {
    i = skipWhitespace(xmlData, i);
    let startIndex = i;
    while (i < xmlData.length && !/\s/.test(xmlData[i])) {
      i++;
    }
    let elementName = xmlData.substring(startIndex, i);
    validateEntityName2(elementName);
    i = skipWhitespace(xmlData, i);
    startIndex = i;
    while (i < xmlData.length && !/\s/.test(xmlData[i])) {
      i++;
    }
    let attributeName = xmlData.substring(startIndex, i);
    if (!validateEntityName2(attributeName)) {
      throw new Error(`Invalid attribute name: "${attributeName}"`);
    }
    i = skipWhitespace(xmlData, i);
    let attributeType = "";
    if (xmlData.substring(i, i + 8).toUpperCase() === "NOTATION") {
      attributeType = "NOTATION";
      i += 8;
      i = skipWhitespace(xmlData, i);
      if (xmlData[i] !== "(") {
        throw new Error(`Expected '(', found "${xmlData[i]}"`);
      }
      i++;
      let allowedNotations = [];
      while (i < xmlData.length && xmlData[i] !== ")") {
        const startIndex2 = i;
        while (i < xmlData.length && xmlData[i] !== "|" && xmlData[i] !== ")") {
          i++;
        }
        let notation = xmlData.substring(startIndex2, i);
        notation = notation.trim();
        if (!validateEntityName2(notation)) {
          throw new Error(`Invalid notation name: "${notation}"`);
        }
        allowedNotations.push(notation);
        if (xmlData[i] === "|") {
          i++;
          i = skipWhitespace(xmlData, i);
        }
      }
      if (xmlData[i] !== ")") {
        throw new Error("Unterminated list of notations");
      }
      i++;
      attributeType += " (" + allowedNotations.join("|") + ")";
    } else {
      const startIndex2 = i;
      while (i < xmlData.length && !/\s/.test(xmlData[i])) {
        i++;
      }
      attributeType += xmlData.substring(startIndex2, i);
      const validTypes = ["CDATA", "ID", "IDREF", "IDREFS", "ENTITY", "ENTITIES", "NMTOKEN", "NMTOKENS"];
      if (!this.suppressValidationErr && !validTypes.includes(attributeType.toUpperCase())) {
        throw new Error(`Invalid attribute type: "${attributeType}"`);
      }
    }
    i = skipWhitespace(xmlData, i);
    let defaultValue = "";
    if (xmlData.substring(i, i + 8).toUpperCase() === "#REQUIRED") {
      defaultValue = "#REQUIRED";
      i += 8;
    } else if (xmlData.substring(i, i + 7).toUpperCase() === "#IMPLIED") {
      defaultValue = "#IMPLIED";
      i += 7;
    } else {
      [i, defaultValue] = this.readIdentifierVal(xmlData, i, "ATTLIST");
    }
    return {
      elementName,
      attributeName,
      attributeType,
      defaultValue,
      index: i
    };
  }
};
var skipWhitespace = (data, index) => {
  while (index < data.length && /\s/.test(data[index])) {
    index++;
  }
  return index;
};
function hasSeq(data, seq, i) {
  for (let j = 0; j < seq.length; j++) {
    if (seq[j] !== data[i + j + 1]) return false;
  }
  return true;
}
function validateEntityName2(name) {
  if (isName(name))
    return name;
  else
    throw new Error(`Invalid entity name ${name}`);
}

// ../../../../../../projects/tockteam/node_modules/.pnpm/strnum@2.2.3/node_modules/strnum/strnum.js
var hexRegex = /^[-+]?0x[a-fA-F0-9]+$/;
var numRegex = /^([\-\+])?(0*)([0-9]*(\.[0-9]*)?)$/;
var consider = {
  hex: true,
  // oct: false,
  leadingZeros: true,
  decimalPoint: ".",
  eNotation: true,
  //skipLike: /regex/,
  infinity: "original"
  // "null", "infinity" (Infinity type), "string" ("Infinity" (the string literal))
};
function toNumber(str, options = {}) {
  options = Object.assign({}, consider, options);
  if (!str || typeof str !== "string") return str;
  let trimmedStr = str.trim();
  if (trimmedStr.length === 0) return str;
  else if (options.skipLike !== void 0 && options.skipLike.test(trimmedStr)) return str;
  else if (trimmedStr === "0") return 0;
  else if (options.hex && hexRegex.test(trimmedStr)) {
    return parse_int(trimmedStr, 16);
  } else if (!isFinite(trimmedStr)) {
    return handleInfinity(str, Number(trimmedStr), options);
  } else if (trimmedStr.includes("e") || trimmedStr.includes("E")) {
    return resolveEnotation(str, trimmedStr, options);
  } else {
    const match = numRegex.exec(trimmedStr);
    if (match) {
      const sign = match[1] || "";
      const leadingZeros = match[2];
      let numTrimmedByZeros = trimZeros(match[3]);
      const decimalAdjacentToLeadingZeros = sign ? (
        // 0., -00., 000.
        str[leadingZeros.length + 1] === "."
      ) : str[leadingZeros.length] === ".";
      if (!options.leadingZeros && (leadingZeros.length > 1 || leadingZeros.length === 1 && !decimalAdjacentToLeadingZeros)) {
        return str;
      } else {
        const num = Number(trimmedStr);
        const parsedStr = String(num);
        if (num === 0) return num;
        if (parsedStr.search(/[eE]/) !== -1) {
          if (options.eNotation) return num;
          else return str;
        } else if (trimmedStr.indexOf(".") !== -1) {
          if (parsedStr === "0") return num;
          else if (parsedStr === numTrimmedByZeros) return num;
          else if (parsedStr === `${sign}${numTrimmedByZeros}`) return num;
          else return str;
        }
        let n = leadingZeros ? numTrimmedByZeros : trimmedStr;
        if (leadingZeros) {
          return n === parsedStr || sign + n === parsedStr ? num : str;
        } else {
          return n === parsedStr || n === sign + parsedStr ? num : str;
        }
      }
    } else {
      return str;
    }
  }
}
var eNotationRegx = /^([-+])?(0*)(\d*(\.\d*)?[eE][-\+]?\d+)$/;
function resolveEnotation(str, trimmedStr, options) {
  if (!options.eNotation) return str;
  const notation = trimmedStr.match(eNotationRegx);
  if (notation) {
    let sign = notation[1] || "";
    const eChar = notation[3].indexOf("e") === -1 ? "E" : "e";
    const leadingZeros = notation[2];
    const eAdjacentToLeadingZeros = sign ? (
      // 0E.
      str[leadingZeros.length + 1] === eChar
    ) : str[leadingZeros.length] === eChar;
    if (leadingZeros.length > 1 && eAdjacentToLeadingZeros) return str;
    else if (leadingZeros.length === 1 && (notation[3].startsWith(`.${eChar}`) || notation[3][0] === eChar)) {
      return Number(trimmedStr);
    } else if (leadingZeros.length > 0) {
      if (options.leadingZeros && !eAdjacentToLeadingZeros) {
        trimmedStr = (notation[1] || "") + notation[3];
        return Number(trimmedStr);
      } else return str;
    } else {
      return Number(trimmedStr);
    }
  } else {
    return str;
  }
}
function trimZeros(numStr) {
  if (numStr && numStr.indexOf(".") !== -1) {
    numStr = numStr.replace(/0+$/, "");
    if (numStr === ".") numStr = "0";
    else if (numStr[0] === ".") numStr = "0" + numStr;
    else if (numStr[numStr.length - 1] === ".") numStr = numStr.substring(0, numStr.length - 1);
    return numStr;
  }
  return numStr;
}
function parse_int(numStr, base) {
  if (parseInt) return parseInt(numStr, base);
  else if (Number.parseInt) return Number.parseInt(numStr, base);
  else if (window && window.parseInt) return window.parseInt(numStr, base);
  else throw new Error("parseInt, Number.parseInt, window.parseInt are not supported");
}
function handleInfinity(str, num, options) {
  const isPositive = num === Infinity;
  switch (options.infinity.toLowerCase()) {
    case "null":
      return null;
    case "infinity":
      return num;
    // Return Infinity or -Infinity
    case "string":
      return isPositive ? "Infinity" : "-Infinity";
    case "original":
    default:
      return str;
  }
}

// ../../../../../../projects/tockteam/node_modules/.pnpm/fast-xml-parser@5.7.0/node_modules/fast-xml-parser/src/ignoreAttributes.js
function getIgnoreAttributesFn(ignoreAttributes) {
  if (typeof ignoreAttributes === "function") {
    return ignoreAttributes;
  }
  if (Array.isArray(ignoreAttributes)) {
    return (attrName) => {
      for (const pattern of ignoreAttributes) {
        if (typeof pattern === "string" && attrName === pattern) {
          return true;
        }
        if (pattern instanceof RegExp && pattern.test(attrName)) {
          return true;
        }
      }
    };
  }
  return () => false;
}

// ../../../../../../projects/tockteam/node_modules/.pnpm/path-expression-matcher@1.5.0/node_modules/path-expression-matcher/src/Expression.js
var Expression = class {
  /**
   * Create a new Expression
   * @param {string} pattern - Pattern string (e.g., "root.users.user", "..user[id]")
   * @param {Object} options - Configuration options
   * @param {string} options.separator - Path separator (default: '.')
   */
  constructor(pattern, options = {}, data) {
    this.pattern = pattern;
    this.separator = options.separator || ".";
    this.segments = this._parse(pattern);
    this.data = data;
    this._hasDeepWildcard = this.segments.some((seg) => seg.type === "deep-wildcard");
    this._hasAttributeCondition = this.segments.some((seg) => seg.attrName !== void 0);
    this._hasPositionSelector = this.segments.some((seg) => seg.position !== void 0);
  }
  /**
   * Parse pattern string into segments
   * @private
   * @param {string} pattern - Pattern to parse
   * @returns {Array} Array of segment objects
   */
  _parse(pattern) {
    const segments = [];
    let i = 0;
    let currentPart = "";
    while (i < pattern.length) {
      if (pattern[i] === this.separator) {
        if (i + 1 < pattern.length && pattern[i + 1] === this.separator) {
          if (currentPart.trim()) {
            segments.push(this._parseSegment(currentPart.trim()));
            currentPart = "";
          }
          segments.push({ type: "deep-wildcard" });
          i += 2;
        } else {
          if (currentPart.trim()) {
            segments.push(this._parseSegment(currentPart.trim()));
          }
          currentPart = "";
          i++;
        }
      } else {
        currentPart += pattern[i];
        i++;
      }
    }
    if (currentPart.trim()) {
      segments.push(this._parseSegment(currentPart.trim()));
    }
    return segments;
  }
  /**
   * Parse a single segment
   * @private
   * @param {string} part - Segment string (e.g., "user", "ns::user", "user[id]", "ns::user:first")
   * @returns {Object} Segment object
   */
  _parseSegment(part) {
    const segment = { type: "tag" };
    let bracketContent = null;
    let withoutBrackets = part;
    const bracketMatch = part.match(/^([^\[]+)(\[[^\]]*\])(.*)$/);
    if (bracketMatch) {
      withoutBrackets = bracketMatch[1] + bracketMatch[3];
      if (bracketMatch[2]) {
        const content = bracketMatch[2].slice(1, -1);
        if (content) {
          bracketContent = content;
        }
      }
    }
    let namespace = void 0;
    let tagAndPosition = withoutBrackets;
    if (withoutBrackets.includes("::")) {
      const nsIndex = withoutBrackets.indexOf("::");
      namespace = withoutBrackets.substring(0, nsIndex).trim();
      tagAndPosition = withoutBrackets.substring(nsIndex + 2).trim();
      if (!namespace) {
        throw new Error(`Invalid namespace in pattern: ${part}`);
      }
    }
    let tag = void 0;
    let positionMatch = null;
    if (tagAndPosition.includes(":")) {
      const colonIndex = tagAndPosition.lastIndexOf(":");
      const tagPart = tagAndPosition.substring(0, colonIndex).trim();
      const posPart = tagAndPosition.substring(colonIndex + 1).trim();
      const isPositionKeyword = ["first", "last", "odd", "even"].includes(posPart) || /^nth\(\d+\)$/.test(posPart);
      if (isPositionKeyword) {
        tag = tagPart;
        positionMatch = posPart;
      } else {
        tag = tagAndPosition;
      }
    } else {
      tag = tagAndPosition;
    }
    if (!tag) {
      throw new Error(`Invalid segment pattern: ${part}`);
    }
    segment.tag = tag;
    if (namespace) {
      segment.namespace = namespace;
    }
    if (bracketContent) {
      if (bracketContent.includes("=")) {
        const eqIndex = bracketContent.indexOf("=");
        segment.attrName = bracketContent.substring(0, eqIndex).trim();
        segment.attrValue = bracketContent.substring(eqIndex + 1).trim();
      } else {
        segment.attrName = bracketContent.trim();
      }
    }
    if (positionMatch) {
      const nthMatch = positionMatch.match(/^nth\((\d+)\)$/);
      if (nthMatch) {
        segment.position = "nth";
        segment.positionValue = parseInt(nthMatch[1], 10);
      } else {
        segment.position = positionMatch;
      }
    }
    return segment;
  }
  /**
   * Get the number of segments
   * @returns {number}
   */
  get length() {
    return this.segments.length;
  }
  /**
   * Check if expression contains deep wildcard
   * @returns {boolean}
   */
  hasDeepWildcard() {
    return this._hasDeepWildcard;
  }
  /**
   * Check if expression has attribute conditions
   * @returns {boolean}
   */
  hasAttributeCondition() {
    return this._hasAttributeCondition;
  }
  /**
   * Check if expression has position selectors
   * @returns {boolean}
   */
  hasPositionSelector() {
    return this._hasPositionSelector;
  }
  /**
   * Get string representation
   * @returns {string}
   */
  toString() {
    return this.pattern;
  }
};

// ../../../../../../projects/tockteam/node_modules/.pnpm/path-expression-matcher@1.5.0/node_modules/path-expression-matcher/src/ExpressionSet.js
var ExpressionSet = class {
  constructor() {
    this._byDepthAndTag = /* @__PURE__ */ new Map();
    this._wildcardByDepth = /* @__PURE__ */ new Map();
    this._deepWildcards = [];
    this._patterns = /* @__PURE__ */ new Set();
    this._sealed = false;
  }
  /**
   * Add an Expression to the set.
   * Duplicate patterns (same pattern string) are silently ignored.
   *
   * @param {import('./Expression.js').default} expression - A pre-constructed Expression instance
   * @returns {this} for chaining
   * @throws {TypeError} if called after seal()
   *
   * @example
   * set.add(new Expression('root.users.user'));
   * set.add(new Expression('..script'));
   */
  add(expression) {
    if (this._sealed) {
      throw new TypeError(
        "ExpressionSet is sealed. Create a new ExpressionSet to add more expressions."
      );
    }
    if (this._patterns.has(expression.pattern)) return this;
    this._patterns.add(expression.pattern);
    if (expression.hasDeepWildcard()) {
      this._deepWildcards.push(expression);
      return this;
    }
    const depth = expression.length;
    const lastSeg = expression.segments[expression.segments.length - 1];
    const tag = lastSeg?.tag;
    if (!tag || tag === "*") {
      if (!this._wildcardByDepth.has(depth)) this._wildcardByDepth.set(depth, []);
      this._wildcardByDepth.get(depth).push(expression);
    } else {
      const key = `${depth}:${tag}`;
      if (!this._byDepthAndTag.has(key)) this._byDepthAndTag.set(key, []);
      this._byDepthAndTag.get(key).push(expression);
    }
    return this;
  }
  /**
   * Add multiple expressions at once.
   *
   * @param {import('./Expression.js').default[]} expressions - Array of Expression instances
   * @returns {this} for chaining
   *
   * @example
   * set.addAll([
   *   new Expression('root.users.user'),
   *   new Expression('root.config.setting'),
   * ]);
   */
  addAll(expressions) {
    for (const expr of expressions) this.add(expr);
    return this;
  }
  /**
   * Check whether a pattern string is already present in the set.
   *
   * @param {import('./Expression.js').default} expression
   * @returns {boolean}
   */
  has(expression) {
    return this._patterns.has(expression.pattern);
  }
  /**
   * Number of expressions in the set.
   * @type {number}
   */
  get size() {
    return this._patterns.size;
  }
  /**
   * Seal the set against further modifications.
   * Useful to prevent accidental mutations after config is built.
   * Calling add() or addAll() on a sealed set throws a TypeError.
   *
   * @returns {this}
   */
  seal() {
    this._sealed = true;
    return this;
  }
  /**
   * Whether the set has been sealed.
   * @type {boolean}
   */
  get isSealed() {
    return this._sealed;
  }
  /**
   * Test whether the matcher's current path matches any expression in the set.
   *
   * Evaluation order (cheapest → most expensive):
   *  1. Exact depth + tag bucket  — O(1) lookup, typically 0–2 expressions
   *  2. Depth-only wildcard bucket — O(1) lookup, rare
   *  3. Deep-wildcard list         — always checked, but usually small
   *
   * @param {import('./Matcher.js').default} matcher - Matcher instance (or readOnly view)
   * @returns {boolean} true if any expression matches the current path
   *
   * @example
   * if (stopNodes.matchesAny(matcher)) {
   *   // handle stop node
   * }
   */
  matchesAny(matcher) {
    return this.findMatch(matcher) !== null;
  }
  /**
  * Find and return the first Expression that matches the matcher's current path.
  *
  * Uses the same evaluation order as matchesAny (cheapest → most expensive):
  *  1. Exact depth + tag bucket
  *  2. Depth-only wildcard bucket
  *  3. Deep-wildcard list
  *
  * @param {import('./Matcher.js').default} matcher - Matcher instance (or readOnly view)
  * @returns {import('./Expression.js').default | null} the first matching Expression, or null
  *
  * @example
  * const expr = stopNodes.findMatch(matcher);
  * if (expr) {
  *   // access expr.config, expr.pattern, etc.
  * }
  */
  findMatch(matcher) {
    const depth = matcher.getDepth();
    const tag = matcher.getCurrentTag();
    const exactKey = `${depth}:${tag}`;
    const exactBucket = this._byDepthAndTag.get(exactKey);
    if (exactBucket) {
      for (let i = 0; i < exactBucket.length; i++) {
        if (matcher.matches(exactBucket[i])) return exactBucket[i];
      }
    }
    const wildcardBucket = this._wildcardByDepth.get(depth);
    if (wildcardBucket) {
      for (let i = 0; i < wildcardBucket.length; i++) {
        if (matcher.matches(wildcardBucket[i])) return wildcardBucket[i];
      }
    }
    for (let i = 0; i < this._deepWildcards.length; i++) {
      if (matcher.matches(this._deepWildcards[i])) return this._deepWildcards[i];
    }
    return null;
  }
};

// ../../../../../../projects/tockteam/node_modules/.pnpm/path-expression-matcher@1.5.0/node_modules/path-expression-matcher/src/Matcher.js
var MatcherView = class {
  /**
   * @param {Matcher} matcher - The parent Matcher instance to read from.
   */
  constructor(matcher) {
    this._matcher = matcher;
  }
  /**
   * Get the path separator used by the parent matcher.
   * @returns {string}
   */
  get separator() {
    return this._matcher.separator;
  }
  /**
   * Get current tag name.
   * @returns {string|undefined}
   */
  getCurrentTag() {
    const path = this._matcher.path;
    return path.length > 0 ? path[path.length - 1].tag : void 0;
  }
  /**
   * Get current namespace.
   * @returns {string|undefined}
   */
  getCurrentNamespace() {
    const path = this._matcher.path;
    return path.length > 0 ? path[path.length - 1].namespace : void 0;
  }
  /**
   * Get current node's attribute value.
   * @param {string} attrName
   * @returns {*}
   */
  getAttrValue(attrName) {
    const path = this._matcher.path;
    if (path.length === 0) return void 0;
    return path[path.length - 1].values?.[attrName];
  }
  /**
   * Check if current node has an attribute.
   * @param {string} attrName
   * @returns {boolean}
   */
  hasAttr(attrName) {
    const path = this._matcher.path;
    if (path.length === 0) return false;
    const current = path[path.length - 1];
    return current.values !== void 0 && attrName in current.values;
  }
  /**
   * Get current node's sibling position (child index in parent).
   * @returns {number}
   */
  getPosition() {
    const path = this._matcher.path;
    if (path.length === 0) return -1;
    return path[path.length - 1].position ?? 0;
  }
  /**
   * Get current node's repeat counter (occurrence count of this tag name).
   * @returns {number}
   */
  getCounter() {
    const path = this._matcher.path;
    if (path.length === 0) return -1;
    return path[path.length - 1].counter ?? 0;
  }
  /**
   * Get current node's sibling index (alias for getPosition).
   * @returns {number}
   * @deprecated Use getPosition() or getCounter() instead
   */
  getIndex() {
    return this.getPosition();
  }
  /**
   * Get current path depth.
   * @returns {number}
   */
  getDepth() {
    return this._matcher.path.length;
  }
  /**
   * Get path as string.
   * @param {string} [separator] - Optional separator (uses default if not provided)
   * @param {boolean} [includeNamespace=true]
   * @returns {string}
   */
  toString(separator2, includeNamespace = true) {
    return this._matcher.toString(separator2, includeNamespace);
  }
  /**
   * Get path as array of tag names.
   * @returns {string[]}
   */
  toArray() {
    return this._matcher.path.map((n) => n.tag);
  }
  /**
   * Match current path against an Expression.
   * @param {Expression} expression
   * @returns {boolean}
   */
  matches(expression) {
    return this._matcher.matches(expression);
  }
  /**
   * Match any expression in the given set against the current path.
   * @param {ExpressionSet} exprSet
   * @returns {boolean}
   */
  matchesAny(exprSet) {
    return exprSet.matchesAny(this._matcher);
  }
};
var Matcher = class {
  /**
   * Create a new Matcher.
   * @param {Object} [options={}]
   * @param {string} [options.separator='.'] - Default path separator
   */
  constructor(options = {}) {
    this.separator = options.separator || ".";
    this.path = [];
    this.siblingStacks = [];
    this._pathStringCache = null;
    this._view = new MatcherView(this);
  }
  /**
   * Push a new tag onto the path.
   * @param {string} tagName
   * @param {Object|null} [attrValues=null]
   * @param {string|null} [namespace=null]
   */
  push(tagName, attrValues = null, namespace = null) {
    this._pathStringCache = null;
    if (this.path.length > 0) {
      this.path[this.path.length - 1].values = void 0;
    }
    const currentLevel = this.path.length;
    if (!this.siblingStacks[currentLevel]) {
      this.siblingStacks[currentLevel] = /* @__PURE__ */ new Map();
    }
    const siblings = this.siblingStacks[currentLevel];
    const siblingKey = namespace ? `${namespace}:${tagName}` : tagName;
    const counter = siblings.get(siblingKey) || 0;
    let position = 0;
    for (const count of siblings.values()) {
      position += count;
    }
    siblings.set(siblingKey, counter + 1);
    const node = {
      tag: tagName,
      position,
      counter
    };
    if (namespace !== null && namespace !== void 0) {
      node.namespace = namespace;
    }
    if (attrValues !== null && attrValues !== void 0) {
      node.values = attrValues;
    }
    this.path.push(node);
  }
  /**
   * Pop the last tag from the path.
   * @returns {Object|undefined} The popped node
   */
  pop() {
    if (this.path.length === 0) return void 0;
    this._pathStringCache = null;
    const node = this.path.pop();
    if (this.siblingStacks.length > this.path.length + 1) {
      this.siblingStacks.length = this.path.length + 1;
    }
    return node;
  }
  /**
   * Update current node's attribute values.
   * Useful when attributes are parsed after push.
   * @param {Object} attrValues
   */
  updateCurrent(attrValues) {
    if (this.path.length > 0) {
      const current = this.path[this.path.length - 1];
      if (attrValues !== null && attrValues !== void 0) {
        current.values = attrValues;
      }
    }
  }
  /**
   * Get current tag name.
   * @returns {string|undefined}
   */
  getCurrentTag() {
    return this.path.length > 0 ? this.path[this.path.length - 1].tag : void 0;
  }
  /**
   * Get current namespace.
   * @returns {string|undefined}
   */
  getCurrentNamespace() {
    return this.path.length > 0 ? this.path[this.path.length - 1].namespace : void 0;
  }
  /**
   * Get current node's attribute value.
   * @param {string} attrName
   * @returns {*}
   */
  getAttrValue(attrName) {
    if (this.path.length === 0) return void 0;
    return this.path[this.path.length - 1].values?.[attrName];
  }
  /**
   * Check if current node has an attribute.
   * @param {string} attrName
   * @returns {boolean}
   */
  hasAttr(attrName) {
    if (this.path.length === 0) return false;
    const current = this.path[this.path.length - 1];
    return current.values !== void 0 && attrName in current.values;
  }
  /**
   * Get current node's sibling position (child index in parent).
   * @returns {number}
   */
  getPosition() {
    if (this.path.length === 0) return -1;
    return this.path[this.path.length - 1].position ?? 0;
  }
  /**
   * Get current node's repeat counter (occurrence count of this tag name).
   * @returns {number}
   */
  getCounter() {
    if (this.path.length === 0) return -1;
    return this.path[this.path.length - 1].counter ?? 0;
  }
  /**
   * Get current node's sibling index (alias for getPosition).
   * @returns {number}
   * @deprecated Use getPosition() or getCounter() instead
   */
  getIndex() {
    return this.getPosition();
  }
  /**
   * Get current path depth.
   * @returns {number}
   */
  getDepth() {
    return this.path.length;
  }
  /**
   * Get path as string.
   * @param {string} [separator] - Optional separator (uses default if not provided)
   * @param {boolean} [includeNamespace=true]
   * @returns {string}
   */
  toString(separator2, includeNamespace = true) {
    const sep = separator2 || this.separator;
    const isDefault = sep === this.separator && includeNamespace === true;
    if (isDefault) {
      if (this._pathStringCache !== null) {
        return this._pathStringCache;
      }
      const result = this.path.map(
        (n) => n.namespace ? `${n.namespace}:${n.tag}` : n.tag
      ).join(sep);
      this._pathStringCache = result;
      return result;
    }
    return this.path.map(
      (n) => includeNamespace && n.namespace ? `${n.namespace}:${n.tag}` : n.tag
    ).join(sep);
  }
  /**
   * Get path as array of tag names.
   * @returns {string[]}
   */
  toArray() {
    return this.path.map((n) => n.tag);
  }
  /**
   * Reset the path to empty.
   */
  reset() {
    this._pathStringCache = null;
    this.path = [];
    this.siblingStacks = [];
  }
  /**
   * Match current path against an Expression.
   * @param {Expression} expression
   * @returns {boolean}
   */
  matches(expression) {
    const segments = expression.segments;
    if (segments.length === 0) {
      return false;
    }
    if (expression.hasDeepWildcard()) {
      return this._matchWithDeepWildcard(segments);
    }
    return this._matchSimple(segments);
  }
  /**
   * @private
   */
  _matchSimple(segments) {
    if (this.path.length !== segments.length) {
      return false;
    }
    for (let i = 0; i < segments.length; i++) {
      if (!this._matchSegment(segments[i], this.path[i], i === this.path.length - 1)) {
        return false;
      }
    }
    return true;
  }
  /**
   * @private
   */
  _matchWithDeepWildcard(segments) {
    let pathIdx = this.path.length - 1;
    let segIdx = segments.length - 1;
    while (segIdx >= 0 && pathIdx >= 0) {
      const segment = segments[segIdx];
      if (segment.type === "deep-wildcard") {
        segIdx--;
        if (segIdx < 0) {
          return true;
        }
        const nextSeg = segments[segIdx];
        let found = false;
        for (let i = pathIdx; i >= 0; i--) {
          if (this._matchSegment(nextSeg, this.path[i], i === this.path.length - 1)) {
            pathIdx = i - 1;
            segIdx--;
            found = true;
            break;
          }
        }
        if (!found) {
          return false;
        }
      } else {
        if (!this._matchSegment(segment, this.path[pathIdx], pathIdx === this.path.length - 1)) {
          return false;
        }
        pathIdx--;
        segIdx--;
      }
    }
    return segIdx < 0;
  }
  /**
   * @private
   */
  _matchSegment(segment, node, isCurrentNode) {
    if (segment.tag !== "*" && segment.tag !== node.tag) {
      return false;
    }
    if (segment.namespace !== void 0) {
      if (segment.namespace !== "*" && segment.namespace !== node.namespace) {
        return false;
      }
    }
    if (segment.attrName !== void 0) {
      if (!isCurrentNode) {
        return false;
      }
      if (!node.values || !(segment.attrName in node.values)) {
        return false;
      }
      if (segment.attrValue !== void 0) {
        if (String(node.values[segment.attrName]) !== String(segment.attrValue)) {
          return false;
        }
      }
    }
    if (segment.position !== void 0) {
      if (!isCurrentNode) {
        return false;
      }
      const counter = node.counter ?? 0;
      if (segment.position === "first" && counter !== 0) {
        return false;
      } else if (segment.position === "odd" && counter % 2 !== 1) {
        return false;
      } else if (segment.position === "even" && counter % 2 !== 0) {
        return false;
      } else if (segment.position === "nth" && counter !== segment.positionValue) {
        return false;
      }
    }
    return true;
  }
  /**
   * Match any expression in the given set against the current path.
   * @param {ExpressionSet} exprSet
   * @returns {boolean}
   */
  matchesAny(exprSet) {
    return exprSet.matchesAny(this);
  }
  /**
   * Create a snapshot of current state.
   * @returns {Object}
   */
  snapshot() {
    return {
      path: this.path.map((node) => ({ ...node })),
      siblingStacks: this.siblingStacks.map((map) => new Map(map))
    };
  }
  /**
   * Restore state from snapshot.
   * @param {Object} snapshot
   */
  restore(snapshot) {
    this._pathStringCache = null;
    this.path = snapshot.path.map((node) => ({ ...node }));
    this.siblingStacks = snapshot.siblingStacks.map((map) => new Map(map));
  }
  /**
   * Return the read-only {@link MatcherView} for this matcher.
   *
   * The same instance is returned on every call — no allocation occurs.
   * It always reflects the current parser state and is safe to pass to
   * user callbacks without risk of accidental mutation.
   *
   * @returns {MatcherView}
   *
   * @example
   * const view = matcher.readOnly();
   * // pass view to callbacks — it stays in sync automatically
   * view.matches(expr);       // ✓
   * view.getCurrentTag();     // ✓
   * // view.push(...)         // ✗ method does not exist — caught by TypeScript
   */
  readOnly() {
    return this._view;
  }
};

// ../../../../../../projects/tockteam/node_modules/.pnpm/fast-xml-parser@5.7.0/node_modules/fast-xml-parser/src/xmlparser/OrderedObjParser.js
function extractRawAttributes(prefixedAttrs, options) {
  if (!prefixedAttrs) return {};
  const attrs = options.attributesGroupName ? prefixedAttrs[options.attributesGroupName] : prefixedAttrs;
  if (!attrs) return {};
  const rawAttrs = {};
  for (const key in attrs) {
    if (key.startsWith(options.attributeNamePrefix)) {
      const rawName = key.substring(options.attributeNamePrefix.length);
      rawAttrs[rawName] = attrs[key];
    } else {
      rawAttrs[key] = attrs[key];
    }
  }
  return rawAttrs;
}
function extractNamespace(rawTagName) {
  if (!rawTagName || typeof rawTagName !== "string") return void 0;
  const colonIndex = rawTagName.indexOf(":");
  if (colonIndex !== -1 && colonIndex > 0) {
    const ns = rawTagName.substring(0, colonIndex);
    if (ns !== "xmlns") {
      return ns;
    }
  }
  return void 0;
}
var OrderedObjParser = class {
  constructor(options) {
    this.options = options;
    this.currentNode = null;
    this.tagsNodeStack = [];
    this.parseXml = parseXml;
    this.parseTextData = parseTextData;
    this.resolveNameSpace = resolveNameSpace;
    this.buildAttributesMap = buildAttributesMap;
    this.isItStopNode = isItStopNode;
    this.replaceEntitiesValue = replaceEntitiesValue;
    this.readStopNodeData = readStopNodeData;
    this.saveTextToParentTag = saveTextToParentTag;
    this.addChild = addChild;
    this.ignoreAttributesFn = getIgnoreAttributesFn(this.options.ignoreAttributes);
    this.entityExpansionCount = 0;
    this.currentExpandedLength = 0;
    let namedEntities = { ...XML };
    if (this.options.entityDecoder) {
      this.entityDecoder = this.options.entityDecoder;
    } else {
      if (typeof this.options.htmlEntities === "object") namedEntities = this.options.htmlEntities;
      else if (this.options.htmlEntities === true) namedEntities = { ...COMMON_HTML, ...CURRENCY };
      this.entityDecoder = new EntityDecoder({
        namedEntities,
        numericAllowed: this.options.htmlEntities,
        limit: {
          maxTotalExpansions: this.options.processEntities.maxTotalExpansions,
          maxExpandedLength: this.options.processEntities.maxExpandedLength,
          applyLimitsTo: this.options.processEntities.appliesTo
        }
        //postCheck: resolved => resolved
      });
    }
    this.matcher = new Matcher();
    this.readonlyMatcher = this.matcher.readOnly();
    this.isCurrentNodeStopNode = false;
    this.stopNodeExpressionsSet = new ExpressionSet();
    const stopNodesOpts = this.options.stopNodes;
    if (stopNodesOpts && stopNodesOpts.length > 0) {
      for (let i = 0; i < stopNodesOpts.length; i++) {
        const stopNodeExp = stopNodesOpts[i];
        if (typeof stopNodeExp === "string") {
          this.stopNodeExpressionsSet.add(new Expression(stopNodeExp));
        } else if (stopNodeExp instanceof Expression) {
          this.stopNodeExpressionsSet.add(stopNodeExp);
        }
      }
      this.stopNodeExpressionsSet.seal();
    }
  }
};
function parseTextData(val, tagName, jPath, dontTrim, hasAttributes, isLeafNode, escapeEntities) {
  const options = this.options;
  if (val !== void 0) {
    if (options.trimValues && !dontTrim) {
      val = val.trim();
    }
    if (val.length > 0) {
      if (!escapeEntities) val = this.replaceEntitiesValue(val, tagName, jPath);
      const jPathOrMatcher = options.jPath ? jPath.toString() : jPath;
      const newval = options.tagValueProcessor(tagName, val, jPathOrMatcher, hasAttributes, isLeafNode);
      if (newval === null || newval === void 0) {
        return val;
      } else if (typeof newval !== typeof val || newval !== val) {
        return newval;
      } else if (options.trimValues) {
        return parseValue(val, options.parseTagValue, options.numberParseOptions);
      } else {
        const trimmedVal = val.trim();
        if (trimmedVal === val) {
          return parseValue(val, options.parseTagValue, options.numberParseOptions);
        } else {
          return val;
        }
      }
    }
  }
}
function resolveNameSpace(tagname) {
  if (this.options.removeNSPrefix) {
    const tags2 = tagname.split(":");
    const prefix = tagname.charAt(0) === "/" ? "/" : "";
    if (tags2[0] === "xmlns") {
      return "";
    }
    if (tags2.length === 2) {
      tagname = prefix + tags2[1];
    }
  }
  return tagname;
}
var attrsRegx = new RegExp(`([^\\s=]+)\\s*(=\\s*(['"])([\\s\\S]*?)\\3)?`, "gm");
function buildAttributesMap(attrStr, jPath, tagName, force = false) {
  const options = this.options;
  if (force === true || options.ignoreAttributes !== true && typeof attrStr === "string") {
    const matches = getAllMatches(attrStr, attrsRegx);
    const len = matches.length;
    const attrs = {};
    const processedVals = new Array(len);
    let hasRawAttrs = false;
    const rawAttrsForMatcher = {};
    for (let i = 0; i < len; i++) {
      const attrName = this.resolveNameSpace(matches[i][1]);
      const oldVal = matches[i][4];
      if (attrName.length && oldVal !== void 0) {
        let val = oldVal;
        if (options.trimValues) val = val.trim();
        val = this.replaceEntitiesValue(val, tagName, this.readonlyMatcher);
        processedVals[i] = val;
        rawAttrsForMatcher[attrName] = val;
        hasRawAttrs = true;
      }
    }
    if (hasRawAttrs && typeof jPath === "object" && jPath.updateCurrent) {
      jPath.updateCurrent(rawAttrsForMatcher);
    }
    const jPathStr = options.jPath ? jPath.toString() : this.readonlyMatcher;
    let hasAttrs = false;
    for (let i = 0; i < len; i++) {
      const attrName = this.resolveNameSpace(matches[i][1]);
      if (this.ignoreAttributesFn(attrName, jPathStr)) continue;
      let aName = options.attributeNamePrefix + attrName;
      if (attrName.length) {
        if (options.transformAttributeName) {
          aName = options.transformAttributeName(aName);
        }
        aName = sanitizeName(aName, options);
        if (matches[i][4] !== void 0) {
          const oldVal = processedVals[i];
          const newVal = options.attributeValueProcessor(attrName, oldVal, jPathStr);
          if (newVal === null || newVal === void 0) {
            attrs[aName] = oldVal;
          } else if (typeof newVal !== typeof oldVal || newVal !== oldVal) {
            attrs[aName] = newVal;
          } else {
            attrs[aName] = parseValue(oldVal, options.parseAttributeValue, options.numberParseOptions);
          }
          hasAttrs = true;
        } else if (options.allowBooleanAttributes) {
          attrs[aName] = true;
          hasAttrs = true;
        }
      }
    }
    if (!hasAttrs) return;
    if (options.attributesGroupName) {
      const attrCollection = {};
      attrCollection[options.attributesGroupName] = attrs;
      return attrCollection;
    }
    return attrs;
  }
}
var parseXml = function(xmlData) {
  xmlData = xmlData.replace(/\r\n?/g, "\n");
  const xmlObj = new XmlNode("!xml");
  let currentNode = xmlObj;
  let textData = "";
  this.matcher.reset();
  this.entityDecoder.reset();
  this.entityExpansionCount = 0;
  this.currentExpandedLength = 0;
  const options = this.options;
  const docTypeReader = new DocTypeReader(options.processEntities);
  const xmlLen = xmlData.length;
  for (let i = 0; i < xmlLen; i++) {
    const ch = xmlData[i];
    if (ch === "<") {
      const c1 = xmlData.charCodeAt(i + 1);
      if (c1 === 47) {
        const closeIndex = findClosingIndex(xmlData, ">", i, "Closing Tag is not closed.");
        let tagName = xmlData.substring(i + 2, closeIndex).trim();
        if (options.removeNSPrefix) {
          const colonIndex = tagName.indexOf(":");
          if (colonIndex !== -1) {
            tagName = tagName.substr(colonIndex + 1);
          }
        }
        tagName = transformTagName(options.transformTagName, tagName, "", options).tagName;
        if (currentNode) {
          textData = this.saveTextToParentTag(textData, currentNode, this.readonlyMatcher);
        }
        const lastTagName = this.matcher.getCurrentTag();
        if (tagName && options.unpairedTagsSet.has(tagName)) {
          throw new Error(`Unpaired tag can not be used as closing tag: </${tagName}>`);
        }
        if (lastTagName && options.unpairedTagsSet.has(lastTagName)) {
          this.matcher.pop();
          this.tagsNodeStack.pop();
        }
        this.matcher.pop();
        this.isCurrentNodeStopNode = false;
        currentNode = this.tagsNodeStack.pop();
        textData = "";
        i = closeIndex;
      } else if (c1 === 63) {
        let tagData = readTagExp(xmlData, i, false, "?>");
        if (!tagData) throw new Error("Pi Tag is not closed.");
        textData = this.saveTextToParentTag(textData, currentNode, this.readonlyMatcher);
        const attsMap = this.buildAttributesMap(tagData.tagExp, this.matcher, tagData.tagName, true);
        if (attsMap) {
          const ver = attsMap[this.options.attributeNamePrefix + "version"];
          this.entityDecoder.setXmlVersion(Number(ver) || 1);
        }
        if (options.ignoreDeclaration && tagData.tagName === "?xml" || options.ignorePiTags) {
        } else {
          const childNode = new XmlNode(tagData.tagName);
          childNode.add(options.textNodeName, "");
          if (tagData.tagName !== tagData.tagExp && tagData.attrExpPresent && options.ignoreAttributes !== true) {
            childNode[":@"] = attsMap;
          }
          this.addChild(currentNode, childNode, this.readonlyMatcher, i);
        }
        i = tagData.closeIndex + 1;
      } else if (c1 === 33 && xmlData.charCodeAt(i + 2) === 45 && xmlData.charCodeAt(i + 3) === 45) {
        const endIndex = findClosingIndex(xmlData, "-->", i + 4, "Comment is not closed.");
        if (options.commentPropName) {
          const comment = xmlData.substring(i + 4, endIndex - 2);
          textData = this.saveTextToParentTag(textData, currentNode, this.readonlyMatcher);
          currentNode.add(options.commentPropName, [{ [options.textNodeName]: comment }]);
        }
        i = endIndex;
      } else if (c1 === 33 && xmlData.charCodeAt(i + 2) === 68) {
        const result = docTypeReader.readDocType(xmlData, i);
        this.entityDecoder.addInputEntities(result.entities);
        i = result.i;
      } else if (c1 === 33 && xmlData.charCodeAt(i + 2) === 91) {
        const closeIndex = findClosingIndex(xmlData, "]]>", i, "CDATA is not closed.") - 2;
        const tagExp = xmlData.substring(i + 9, closeIndex);
        textData = this.saveTextToParentTag(textData, currentNode, this.readonlyMatcher);
        let val = this.parseTextData(tagExp, currentNode.tagname, this.readonlyMatcher, true, false, true, true);
        if (val == void 0) val = "";
        if (options.cdataPropName) {
          currentNode.add(options.cdataPropName, [{ [options.textNodeName]: tagExp }]);
        } else {
          currentNode.add(options.textNodeName, val);
        }
        i = closeIndex + 2;
      } else {
        let result = readTagExp(xmlData, i, options.removeNSPrefix);
        if (!result) {
          const context = xmlData.substring(Math.max(0, i - 50), Math.min(xmlLen, i + 50));
          throw new Error(`readTagExp returned undefined at position ${i}. Context: "${context}"`);
        }
        let tagName = result.tagName;
        const rawTagName = result.rawTagName;
        let tagExp = result.tagExp;
        let attrExpPresent = result.attrExpPresent;
        let closeIndex = result.closeIndex;
        ({ tagName, tagExp } = transformTagName(options.transformTagName, tagName, tagExp, options));
        if (options.strictReservedNames && (tagName === options.commentPropName || tagName === options.cdataPropName || tagName === options.textNodeName || tagName === options.attributesGroupName)) {
          throw new Error(`Invalid tag name: ${tagName}`);
        }
        if (currentNode && textData) {
          if (currentNode.tagname !== "!xml") {
            textData = this.saveTextToParentTag(textData, currentNode, this.readonlyMatcher, false);
          }
        }
        const lastTag = currentNode;
        if (lastTag && options.unpairedTagsSet.has(lastTag.tagname)) {
          currentNode = this.tagsNodeStack.pop();
          this.matcher.pop();
        }
        let isSelfClosing = false;
        if (tagExp.length > 0 && tagExp.lastIndexOf("/") === tagExp.length - 1) {
          isSelfClosing = true;
          if (tagName[tagName.length - 1] === "/") {
            tagName = tagName.substr(0, tagName.length - 1);
            tagExp = tagName;
          } else {
            tagExp = tagExp.substr(0, tagExp.length - 1);
          }
          attrExpPresent = tagName !== tagExp;
        }
        let prefixedAttrs = null;
        let rawAttrs = {};
        let namespace = void 0;
        namespace = extractNamespace(rawTagName);
        if (tagName !== xmlObj.tagname) {
          this.matcher.push(tagName, {}, namespace);
        }
        if (tagName !== tagExp && attrExpPresent) {
          prefixedAttrs = this.buildAttributesMap(tagExp, this.matcher, tagName);
          if (prefixedAttrs) {
            rawAttrs = extractRawAttributes(prefixedAttrs, options);
          }
        }
        if (tagName !== xmlObj.tagname) {
          this.isCurrentNodeStopNode = this.isItStopNode();
        }
        const startIndex = i;
        if (this.isCurrentNodeStopNode) {
          let tagContent = "";
          if (isSelfClosing) {
            i = result.closeIndex;
          } else if (options.unpairedTagsSet.has(tagName)) {
            i = result.closeIndex;
          } else {
            const result2 = this.readStopNodeData(xmlData, rawTagName, closeIndex + 1);
            if (!result2) throw new Error(`Unexpected end of ${rawTagName}`);
            i = result2.i;
            tagContent = result2.tagContent;
          }
          const childNode = new XmlNode(tagName);
          if (prefixedAttrs) {
            childNode[":@"] = prefixedAttrs;
          }
          childNode.add(options.textNodeName, tagContent);
          this.matcher.pop();
          this.isCurrentNodeStopNode = false;
          this.addChild(currentNode, childNode, this.readonlyMatcher, startIndex);
        } else {
          if (isSelfClosing) {
            ({ tagName, tagExp } = transformTagName(options.transformTagName, tagName, tagExp, options));
            const childNode = new XmlNode(tagName);
            if (prefixedAttrs) {
              childNode[":@"] = prefixedAttrs;
            }
            this.addChild(currentNode, childNode, this.readonlyMatcher, startIndex);
            this.matcher.pop();
            this.isCurrentNodeStopNode = false;
          } else if (options.unpairedTagsSet.has(tagName)) {
            const childNode = new XmlNode(tagName);
            if (prefixedAttrs) {
              childNode[":@"] = prefixedAttrs;
            }
            this.addChild(currentNode, childNode, this.readonlyMatcher, startIndex);
            this.matcher.pop();
            this.isCurrentNodeStopNode = false;
            i = result.closeIndex;
            continue;
          } else {
            const childNode = new XmlNode(tagName);
            if (this.tagsNodeStack.length > options.maxNestedTags) {
              throw new Error("Maximum nested tags exceeded");
            }
            this.tagsNodeStack.push(currentNode);
            if (prefixedAttrs) {
              childNode[":@"] = prefixedAttrs;
            }
            this.addChild(currentNode, childNode, this.readonlyMatcher, startIndex);
            currentNode = childNode;
          }
          textData = "";
          i = closeIndex;
        }
      }
    } else {
      textData += xmlData[i];
    }
  }
  return xmlObj.child;
};
function addChild(currentNode, childNode, matcher, startIndex) {
  if (!this.options.captureMetaData) startIndex = void 0;
  const jPathOrMatcher = this.options.jPath ? matcher.toString() : matcher;
  const result = this.options.updateTag(childNode.tagname, jPathOrMatcher, childNode[":@"]);
  if (result === false) {
  } else if (typeof result === "string") {
    childNode.tagname = result;
    currentNode.addChild(childNode, startIndex);
  } else {
    currentNode.addChild(childNode, startIndex);
  }
}
function replaceEntitiesValue(val, tagName, jPath) {
  const entityConfig = this.options.processEntities;
  if (!entityConfig || !entityConfig.enabled) {
    return val;
  }
  if (entityConfig.allowedTags) {
    const jPathOrMatcher = this.options.jPath ? jPath.toString() : jPath;
    const allowed = Array.isArray(entityConfig.allowedTags) ? entityConfig.allowedTags.includes(tagName) : entityConfig.allowedTags(tagName, jPathOrMatcher);
    if (!allowed) {
      return val;
    }
  }
  if (entityConfig.tagFilter) {
    const jPathOrMatcher = this.options.jPath ? jPath.toString() : jPath;
    if (!entityConfig.tagFilter(tagName, jPathOrMatcher)) {
      return val;
    }
  }
  return this.entityDecoder.decode(val);
}
function saveTextToParentTag(textData, parentNode, matcher, isLeafNode) {
  if (textData) {
    if (isLeafNode === void 0) isLeafNode = parentNode.child.length === 0;
    textData = this.parseTextData(
      textData,
      parentNode.tagname,
      matcher,
      false,
      parentNode[":@"] ? Object.keys(parentNode[":@"]).length !== 0 : false,
      isLeafNode
    );
    if (textData !== void 0 && textData !== "")
      parentNode.add(this.options.textNodeName, textData);
    textData = "";
  }
  return textData;
}
function isItStopNode() {
  if (this.stopNodeExpressionsSet.size === 0) return false;
  return this.matcher.matchesAny(this.stopNodeExpressionsSet);
}
function tagExpWithClosingIndex(xmlData, i, closingChar = ">") {
  let attrBoundary = 0;
  const chars = [];
  const len = xmlData.length;
  const closeCode0 = closingChar.charCodeAt(0);
  const closeCode1 = closingChar.length > 1 ? closingChar.charCodeAt(1) : -1;
  for (let index = i; index < len; index++) {
    const code = xmlData.charCodeAt(index);
    if (attrBoundary) {
      if (code === attrBoundary) attrBoundary = 0;
    } else if (code === 34 || code === 39) {
      attrBoundary = code;
    } else if (code === closeCode0) {
      if (closeCode1 !== -1) {
        if (xmlData.charCodeAt(index + 1) === closeCode1) {
          return { data: String.fromCharCode(...chars), index };
        }
      } else {
        return { data: String.fromCharCode(...chars), index };
      }
    } else if (code === 9) {
      chars.push(32);
      continue;
    }
    chars.push(code);
  }
}
function findClosingIndex(xmlData, str, i, errMsg) {
  const closingIndex = xmlData.indexOf(str, i);
  if (closingIndex === -1) {
    throw new Error(errMsg);
  } else {
    return closingIndex + str.length - 1;
  }
}
function findClosingChar(xmlData, char, i, errMsg) {
  const closingIndex = xmlData.indexOf(char, i);
  if (closingIndex === -1) throw new Error(errMsg);
  return closingIndex;
}
function readTagExp(xmlData, i, removeNSPrefix, closingChar = ">") {
  const result = tagExpWithClosingIndex(xmlData, i + 1, closingChar);
  if (!result) return;
  let tagExp = result.data;
  const closeIndex = result.index;
  const separatorIndex = tagExp.search(/\s/);
  let tagName = tagExp;
  let attrExpPresent = true;
  if (separatorIndex !== -1) {
    tagName = tagExp.substring(0, separatorIndex);
    tagExp = tagExp.substring(separatorIndex + 1).trimStart();
  }
  const rawTagName = tagName;
  if (removeNSPrefix) {
    const colonIndex = tagName.indexOf(":");
    if (colonIndex !== -1) {
      tagName = tagName.substr(colonIndex + 1);
      attrExpPresent = tagName !== result.data.substr(colonIndex + 1);
    }
  }
  return {
    tagName,
    tagExp,
    closeIndex,
    attrExpPresent,
    rawTagName
  };
}
function readStopNodeData(xmlData, tagName, i) {
  const startIndex = i;
  let openTagCount = 1;
  const xmllen = xmlData.length;
  for (; i < xmllen; i++) {
    if (xmlData[i] === "<") {
      const c1 = xmlData.charCodeAt(i + 1);
      if (c1 === 47) {
        const closeIndex = findClosingChar(xmlData, ">", i, `${tagName} is not closed`);
        let closeTagName = xmlData.substring(i + 2, closeIndex).trim();
        if (closeTagName === tagName) {
          openTagCount--;
          if (openTagCount === 0) {
            return {
              tagContent: xmlData.substring(startIndex, i),
              i: closeIndex
            };
          }
        }
        i = closeIndex;
      } else if (c1 === 63) {
        const closeIndex = findClosingIndex(xmlData, "?>", i + 1, "StopNode is not closed.");
        i = closeIndex;
      } else if (c1 === 33 && xmlData.charCodeAt(i + 2) === 45 && xmlData.charCodeAt(i + 3) === 45) {
        const closeIndex = findClosingIndex(xmlData, "-->", i + 3, "StopNode is not closed.");
        i = closeIndex;
      } else if (c1 === 33 && xmlData.charCodeAt(i + 2) === 91) {
        const closeIndex = findClosingIndex(xmlData, "]]>", i, "StopNode is not closed.") - 2;
        i = closeIndex;
      } else {
        const tagData = readTagExp(xmlData, i, ">");
        if (tagData) {
          const openTagName = tagData && tagData.tagName;
          if (openTagName === tagName && tagData.tagExp[tagData.tagExp.length - 1] !== "/") {
            openTagCount++;
          }
          i = tagData.closeIndex;
        }
      }
    }
  }
}
function parseValue(val, shouldParse, options) {
  if (shouldParse && typeof val === "string") {
    const newval = val.trim();
    if (newval === "true") return true;
    else if (newval === "false") return false;
    else return toNumber(val, options);
  } else {
    if (isExist(val)) {
      return val;
    } else {
      return "";
    }
  }
}
function transformTagName(fn, tagName, tagExp, options) {
  if (fn) {
    const newTagName = fn(tagName);
    if (tagExp === tagName) {
      tagExp = newTagName;
    }
    tagName = newTagName;
  }
  tagName = sanitizeName(tagName, options);
  return { tagName, tagExp };
}
function sanitizeName(name, options) {
  if (criticalProperties.includes(name)) {
    throw new Error(`[SECURITY] Invalid name: "${name}" is a reserved JavaScript keyword that could cause prototype pollution`);
  } else if (DANGEROUS_PROPERTY_NAMES.includes(name)) {
    return options.onDangerousProperty(name);
  }
  return name;
}

// ../../../../../../projects/tockteam/node_modules/.pnpm/fast-xml-parser@5.7.0/node_modules/fast-xml-parser/src/xmlparser/node2json.js
var METADATA_SYMBOL2 = XmlNode.getMetaDataSymbol();
function stripAttributePrefix(attrs, prefix) {
  if (!attrs || typeof attrs !== "object") return {};
  if (!prefix) return attrs;
  const rawAttrs = {};
  for (const key in attrs) {
    if (key.startsWith(prefix)) {
      const rawName = key.substring(prefix.length);
      rawAttrs[rawName] = attrs[key];
    } else {
      rawAttrs[key] = attrs[key];
    }
  }
  return rawAttrs;
}
function prettify(node, options, matcher, readonlyMatcher) {
  return compress(node, options, matcher, readonlyMatcher);
}
function compress(arr, options, matcher, readonlyMatcher) {
  let text2;
  const compressedObj = {};
  for (let i = 0; i < arr.length; i++) {
    const tagObj = arr[i];
    const property = propName(tagObj);
    if (property !== void 0 && property !== options.textNodeName) {
      const rawAttrs = stripAttributePrefix(
        tagObj[":@"] || {},
        options.attributeNamePrefix
      );
      matcher.push(property, rawAttrs);
    }
    if (property === options.textNodeName) {
      if (text2 === void 0) text2 = tagObj[property];
      else text2 += "" + tagObj[property];
    } else if (property === void 0) {
      continue;
    } else if (tagObj[property]) {
      let val = compress(tagObj[property], options, matcher, readonlyMatcher);
      const isLeaf = isLeafTag(val, options);
      if (tagObj[":@"]) {
        assignAttributes(val, tagObj[":@"], readonlyMatcher, options);
      } else if (Object.keys(val).length === 1 && val[options.textNodeName] !== void 0 && !options.alwaysCreateTextNode) {
        val = val[options.textNodeName];
      } else if (Object.keys(val).length === 0) {
        if (options.alwaysCreateTextNode) val[options.textNodeName] = "";
        else val = "";
      }
      if (tagObj[METADATA_SYMBOL2] !== void 0 && typeof val === "object" && val !== null) {
        val[METADATA_SYMBOL2] = tagObj[METADATA_SYMBOL2];
      }
      if (compressedObj[property] !== void 0 && Object.prototype.hasOwnProperty.call(compressedObj, property)) {
        if (!Array.isArray(compressedObj[property])) {
          compressedObj[property] = [compressedObj[property]];
        }
        compressedObj[property].push(val);
      } else {
        const jPathOrMatcher = options.jPath ? readonlyMatcher.toString() : readonlyMatcher;
        if (options.isArray(property, jPathOrMatcher, isLeaf)) {
          compressedObj[property] = [val];
        } else {
          compressedObj[property] = val;
        }
      }
      if (property !== void 0 && property !== options.textNodeName) {
        matcher.pop();
      }
    }
  }
  if (typeof text2 === "string") {
    if (text2.length > 0) compressedObj[options.textNodeName] = text2;
  } else if (text2 !== void 0) compressedObj[options.textNodeName] = text2;
  return compressedObj;
}
function propName(obj) {
  const keys = Object.keys(obj);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (key !== ":@") return key;
  }
}
function assignAttributes(obj, attrMap, readonlyMatcher, options) {
  if (attrMap) {
    const keys = Object.keys(attrMap);
    const len = keys.length;
    for (let i = 0; i < len; i++) {
      const atrrName = keys[i];
      const rawAttrName = atrrName.startsWith(options.attributeNamePrefix) ? atrrName.substring(options.attributeNamePrefix.length) : atrrName;
      const jPathOrMatcher = options.jPath ? readonlyMatcher.toString() + "." + rawAttrName : readonlyMatcher;
      if (options.isArray(atrrName, jPathOrMatcher, true, true)) {
        obj[atrrName] = [attrMap[atrrName]];
      } else {
        obj[atrrName] = attrMap[atrrName];
      }
    }
  }
}
function isLeafTag(obj, options) {
  const { textNodeName } = options;
  const propCount = Object.keys(obj).length;
  if (propCount === 0) {
    return true;
  }
  if (propCount === 1 && (obj[textNodeName] || typeof obj[textNodeName] === "boolean" || obj[textNodeName] === 0)) {
    return true;
  }
  return false;
}

// ../../../../../../projects/tockteam/node_modules/.pnpm/fast-xml-parser@5.7.0/node_modules/fast-xml-parser/src/xmlparser/XMLParser.js
var XMLParser = class {
  constructor(options) {
    this.externalEntities = {};
    this.options = buildOptions(options);
  }
  /**
   * Parse XML dats to JS object 
   * @param {string|Uint8Array} xmlData 
   * @param {boolean|Object} validationOption 
   */
  parse(xmlData, validationOption) {
    if (typeof xmlData !== "string" && xmlData.toString) {
      xmlData = xmlData.toString();
    } else if (typeof xmlData !== "string") {
      throw new Error("XML data is accepted in String or Bytes[] form.");
    }
    if (validationOption) {
      if (validationOption === true) validationOption = {};
      const result = validate(xmlData, validationOption);
      if (result !== true) {
        throw Error(`${result.err.msg}:${result.err.line}:${result.err.col}`);
      }
    }
    const orderedObjParser = new OrderedObjParser(this.options);
    orderedObjParser.entityDecoder.setExternalEntities(this.externalEntities);
    const orderedResult = orderedObjParser.parseXml(xmlData);
    if (this.options.preserveOrder || orderedResult === void 0) return orderedResult;
    else return prettify(orderedResult, this.options, orderedObjParser.matcher, orderedObjParser.readonlyMatcher);
  }
  /**
   * Add Entity which is not by default supported by this library
   * @param {string} key 
   * @param {string} value 
   */
  addEntity(key, value) {
    if (value.indexOf("&") !== -1) {
      throw new Error("Entity value can't have '&'");
    } else if (key.indexOf("&") !== -1 || key.indexOf(";") !== -1) {
      throw new Error("An entity must be set without '&' and ';'. Eg. use '#xD' for '&#xD;'");
    } else if (value === "&") {
      throw new Error("An entity with value '&' is not permitted");
    } else {
      this.externalEntities[key] = value;
    }
  }
  /**
   * Returns a Symbol that can be used to access the metadata
   * property on a node.
   * 
   * If Symbol is not available in the environment, an ordinary property is used
   * and the name of the property is here returned.
   * 
   * The XMLMetaData property is only present when `captureMetaData`
   * is true in the options.
   */
  static getMetaDataSymbol() {
    return XmlNode.getMetaDataSymbol();
  }
};

// ../../../../../../projects/tockteam/node_modules/.pnpm/fast-xml-parser@5.7.0/node_modules/fast-xml-parser/src/fxp.js
var XMLValidator = {
  validate
};

// ../../../../../../projects/tockteam/src/user-raycast-svg-content.ts
var tags = /* @__PURE__ */ new Set(["svg", "g", "defs", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "linearGradient", "radialGradient", "stop", "clipPath", "mask", "use", "image", "text", "tspan", "title", "desc", "symbol"]);
var presentation = /* @__PURE__ */ new Set(["fill", "fill-opacity", "fill-rule", "stroke", "stroke-opacity", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "clip-path", "clip-rule", "mask", "opacity", "color", "stop-color", "stop-opacity", "vector-effect", "text-anchor", "dominant-baseline", "font-family", "font-size", "font-weight", "letter-spacing"]);
var attributes = /* @__PURE__ */ new Set([...presentation, "id", "class", "version", "preserveAspectRatio", "viewBox", "width", "height", "x", "y", "x1", "y1", "x2", "y2", "rx", "ry", "cx", "cy", "r", "d", "points", "transform", "gradientTransform", "gradientUnits", "offset", "maskUnits", "maskContentUnits", "clipPathUnits", "style", "xmlns", "xmlns:xlink", "href", "xlink:href"]);
var fragment = /^#[a-zA-Z_][\w.-]{0,127}$/;
var safeValue = (value) => !/[\\\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]|\/\*|@/u.test(value) && !/\burl\s*\(/i.test(value.replace(/url\(\s*(?:"#[a-zA-Z_][\w.-]{0,127}"|'#[a-zA-Z_][\w.-]{0,127}'|#[a-zA-Z_][\w.-]{0,127})\s*\)/gi, ""));
var isUserRaycastSVGTag = (tag) => tags.has(tag);
function isUserRaycastSVGAttribute(tag, name, value) {
  if (!attributes.has(name) || typeof value !== "string" || value.length > 4096) return false;
  if (name === "xmlns") return value === "http://www.w3.org/2000/svg";
  if (name === "xmlns:xlink") return value === "http://www.w3.org/1999/xlink";
  if (name === "href" || name === "xlink:href") return tag === "use" ? fragment.test(value) : tag === "image" && isUserRaycastRasterSource(value);
  if (!safeValue(value)) return false;
  if (name === "style") {
    const declarations = userRaycastSVGDeclarations(value);
    return !!declarations && declarations.filter((part) => part.trim()).every((part) => {
      const colon = part.indexOf(":");
      return colon > 0 && presentation.has(part.slice(0, colon).trim()) && safeValue(part.slice(colon + 1));
    });
  }
  if (tag === "svg" && (name === "width" || name === "height")) {
    const size = /^(\d+(?:\.\d+)?|\.\d+)(?:px|%)?$/.exec(value);
    return !!size && Number(size[1]) > 0 && Number(size[1]) <= 4096;
  }
  if (name === "viewBox") {
    const numbers2 = value.trim().split(/[\t\n\r ,]+/).map(Number);
    return numbers2.length === 4 && numbers2.every(Number.isFinite) && numbers2[2] > 0 && numbers2[3] > 0 && numbers2[2] <= 4096 && numbers2[3] <= 4096 && numbers2[2] * numbers2[3] <= 8 * 1024 * 1024;
  }
  return true;
}
var isUserRaycastSVGText = (text2) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(text2);
function isUserRaycastSVGGeometry(attrs) {
  const size = (value) => typeof value === "string" && !value.endsWith("%") ? Number.parseFloat(value) : void 0;
  let width = size(attrs.width), height = size(attrs.height);
  const viewBox = typeof attrs.viewBox === "string" ? attrs.viewBox.trim().split(/[\t\n\r ,]+/).map(Number) : void 0;
  if (viewBox && width !== void 0 && height === void 0) height = width * viewBox[3] / viewBox[2];
  if (viewBox && height !== void 0 && width === void 0) width = height * viewBox[2] / viewBox[3];
  return (width === void 0 || width > 0 && width <= 4096) && (height === void 0 || height > 0 && height <= 4096) && (width === void 0 || height === void 0 || width * height <= 8 * 1024 * 1024);
}

// ../../../../../../projects/tockteam/src/user-raycast-svg.ts
var parser = new XMLParser({ preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: "", parseTagValue: false, parseAttributeValue: false, processEntities: true, htmlEntities: true, ignoreDeclaration: true, trimValues: false });
var escape = (text2) => text2.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
var invalid3 = () => {
  throw new Error("Invalid or unsupported Grid SVG image");
};
var xmlEntities = /* @__PURE__ */ new Set(["amp", "lt", "gt", "quot", "apos"]);
var validReferences = (svg) => {
  const content = svg.replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/g, "");
  for (const [, token] of content.matchAll(/&([^;]*);/g)) {
    if (xmlEntities.has(token)) continue;
    if (!/^#(?:x[\da-f]+|\d+)$/i.test(token)) return false;
    const point = token.slice(0, 2).toLowerCase() === "#x" ? Number.parseInt(token.slice(2), 16) : Number(token.slice(1));
    if (!Number.isSafeInteger(point) || point <= 0 || point > 1114111 || point >= 55296 && point <= 57343 || !isUserRaycastSVGText(String.fromCodePoint(point))) return false;
  }
  return true;
};
function prepareUserRaycastSVG(source, colors) {
  const palette2 = colors === void 0 ? void 0 : snapshotUserRaycastSVGPalette(colors);
  const svg = decodeUserRaycastSVG(source);
  if (svg === void 0 || XMLValidator.validate(svg) !== true || !validReferences(svg)) return invalid3();
  const parsed = parser.parse(svg);
  if (!Array.isArray(parsed)) return invalid3();
  const roots = parsed.filter((node) => !Object.hasOwn(node, "#text") || String(node["#text"]).trim());
  if (roots.length !== 1 || !Object.hasOwn(roots[0], "svg")) return invalid3();
  let nodes = 0;
  const admit = (node, depth) => {
    if (++nodes > 512 || depth > 32) return invalid3();
    const keys = Object.keys(node).filter((key) => key !== ":@");
    if (keys.length !== 1) return invalid3();
    const tag = keys[0];
    if (tag === "#text") return typeof node[tag] === "string" && isUserRaycastSVGText(node[tag]) ? node[tag] : invalid3();
    const children = node[tag], raw = node[":@"];
    if (!isUserRaycastSVGTag(tag) || !Array.isArray(children) || raw !== void 0 && (!raw || typeof raw !== "object" || Array.isArray(raw))) return invalid3();
    const attrs = { ...raw ?? {} };
    if (depth === 0 && attrs.xmlns === void 0) attrs.xmlns = "http://www.w3.org/2000/svg";
    const entries = Object.entries(attrs);
    if (entries.length > 32 || !entries.every(([name, value]) => isUserRaycastSVGAttribute(tag, name, value)) || tag === "svg" && !isUserRaycastSVGGeometry(attrs)) return invalid3();
    const values = Object.freeze(Object.fromEntries(entries.map(([name, value]) => [name, palette2 ? resolveUserRaycastSVGPaint(name, value, palette2).value : value])));
    return Object.freeze({ tag, attrs: values, children: Object.freeze(children.map((child) => admit(child, depth + 1))) });
  };
  const root = admit(roots[0], 0);
  if (typeof root === "string") return invalid3();
  const serialize = (node) => typeof node === "string" ? escape(node) : `<${node.tag}${Object.entries(node.attrs).map(([name, value]) => ` ${name}="${escape(value)}"`).join("")}>${node.children.map(serialize).join("")}</${node.tag}>`;
  const result = serialize(root);
  if (Buffer.byteLength(result) > USER_RAYCAST_IMAGE_BYTES) return invalid3();
  return Object.freeze({ source: `data:image/svg+xml;base64,${Buffer.from(result).toString("base64")}`, root });
}

// ../../../../../../projects/tockteam/src/user-raycast-svg-model.ts
var invalid4 = () => {
  throw Error("Invalid or oversized SVG drawing model");
};
var fields2 = {
  svg: ["x", "y", "width", "height"],
  symbol: ["x", "y", "width", "height"],
  use: ["x", "y", "width", "height"],
  image: ["x", "y", "width", "height"],
  rect: ["x", "y", "width", "height", "rx", "ry"],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
  line: ["x1", "y1", "x2", "y2"],
  linearGradient: ["x1", "y1", "x2", "y2"],
  radialGradient: ["cx", "cy", "r"],
  mask: ["x", "y", "width", "height"],
  text: ["x", "y"],
  tspan: ["x", "y"]
};
var lengths2 = (source, list) => {
  if (!source.trim() || /^,|,$|,[\t\n\r ]*,/.test(source)) return;
  const tokens = list ? source.trim().split(/[\t\n\r ,]+/) : [source];
  if (tokens.length > 256) return;
  const result = [];
  for (const token of tokens) {
    const value = userRaycastSVGLength(token);
    if (!value) return;
    result.push(value);
  }
  return Object.freeze(result);
};
function aspect(source = "xMidYMid meet") {
  if (!userRaycastSVGViewport(void 0, 1, 1, source)) return Object.freeze([0.5, 0.5, 0]);
  const [align, fit] = source.trim().replace(/^defer[\t\n\r ]+/, "").split(/[\t\n\r ]+/);
  if (align === "none") return Object.freeze([0, 0, 2]);
  const fraction = (part) => part === "Min" ? 0 : part === "Mid" ? 0.5 : 1;
  return Object.freeze([fraction(align.slice(1, 4)), fraction(align.slice(5, 8)), fit === "slice" ? 1 : 0]);
}
function style(attrs, resolve) {
  const source = userRaycastSVGStyle(attrs);
  return Object.freeze(Object.fromEntries(Object.entries(source).map(([key, value]) => [
    key,
    ["fill", "stroke", "clip-path", "mask"].includes(key) && typeof value === "object" && !Array.isArray(value) && "ref" in value ? Object.freeze({ ...value, ref: resolve(value.ref, key === "mask" ? ["mask"] : key === "clip-path" ? ["clipPath"] : ["linearGradient", "radialGradient"]) }) : value
  ])));
}
var graphics = ["svg", "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "use", "image", "text", "tspan", "symbol"];
var units = (value, fallback) => value === "userSpaceOnUse" || value === "objectBoundingBox" ? value : fallback;
var defaults = Object.freeze({ fill: -1, stroke: -1, "clip-path": -1, mask: -1, opacity: 1 });
var globalValue = (value) => typeof value === "string" && ["inherit", "initial", "unset", "revert", "revert-layer"].includes(value);
function referenceStyle(node, parent) {
  const result = { ...defaults };
  for (const key of ["fill", "stroke", "clip-path", "mask"]) {
    const value = node.style?.[key], inherited = key === "fill" || key === "stroke";
    if (value === "inherit" || inherited && (value === void 0 || globalValue(value) && value !== "initial")) result[key] = parent[key];
    else if (typeof value === "object" && value !== null && "ref" in value) result[key] = value.ref;
  }
  const opacity = node.style?.opacity;
  result.opacity = opacity === "inherit" ? parent.opacity : typeof opacity === "number" ? opacity : 1;
  return result;
}
var containers = /* @__PURE__ */ new Set(["svg", "g", "symbol", "mask", "clipPath", "text", "tspan"]);
var leaves = /* @__PURE__ */ new Set(["path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "tspan"]);
var inert = /* @__PURE__ */ new Set(["defs", "title", "desc", "symbol", "mask", "clipPath", "linearGradient", "radialGradient", "stop"]);
var workLimits = Object.freeze({ nodes: 8192, commands: 32768, text: 65536, offscreen: 128, pixels: 1024 * 1024 });
function drawingWork(nodes) {
  const originParents = [];
  const original = (index, parent) => {
    originParents[index] = parent;
    const state = referenceStyle(nodes[index], parent);
    for (const child of nodes[index].children) if (typeof child === "number") original(child, state);
  };
  original(0, defaults);
  const work = { nodes: 0, commands: 0, text: 0, offscreen: 0, pixels: 1024 }, active = /* @__PURE__ */ new Set();
  const charge = (key, value) => {
    work[key] += value;
    if (work[key] > workLimits[key]) invalid4();
  };
  const surface = (count) => {
    charge("offscreen", count);
    charge("pixels", count * 1024);
  };
  const visit = (index, parent, depth, referenced = false) => {
    const node = nodes[index];
    if (!referenced && inert.has(node.kind)) return;
    if (depth > 64 || active.has(index)) invalid4();
    active.add(index);
    charge("nodes", 1);
    charge("commands", node.path?.length ?? 0);
    const state = referenceStyle(node, parent);
    const resource = (target) => {
      if (target >= 0) visit(target, originParents[target], depth + 1, true);
    };
    if (graphics.includes(node.kind) || node.kind === "mask" || node.kind === "clipPath") {
      if (state.opacity < 1) surface(1);
      if (state["clip-path"] >= 0) {
        surface(1);
        resource(state["clip-path"]);
      }
      if (state.mask >= 0) {
        surface(2);
        resource(state.mask);
      }
    }
    if (leaves.has(node.kind)) {
      resource(state.fill);
      resource(state.stroke);
    }
    if (node.image) charge("pixels", node.image.pixels);
    if (node.kind === "use") {
      if (node.link !== void 0 && node.link >= 0) visit(node.link, state, depth + 1, true);
    } else if (node.kind === "linearGradient" || node.kind === "radialGradient") {
      for (const child of node.children) if (typeof child === "number" && nodes[child].kind === "stop") visit(child, state, depth + 1, true);
    } else if (containers.has(node.kind)) {
      for (const child of node.children) {
        if (typeof child === "string") charge("text", Buffer.byteLength(child));
        else if (node.kind !== "text" && node.kind !== "tspan" || nodes[child].kind === "tspan") visit(child, state, depth + 1);
      }
    }
    active.delete(index);
  };
  visit(0, defaults, 0);
  return Object.freeze(work);
}
function userRaycastSVGModel(source, colors) {
  const document = prepareUserRaycastSVG(source, colors);
  const elements = [], children = [];
  const flatten = (element) => {
    const index = elements.length;
    elements.push(element);
    children.push([]);
    for (const child of element.children) {
      if (typeof child !== "string") children[index].push(flatten(child));
      else if (element.tag === "text" || element.tag === "tspan") children[index].push(child);
    }
    return index;
  };
  flatten(document.root);
  const ids = /* @__PURE__ */ new Map();
  elements.forEach((element, index) => {
    if (element.attrs.id !== void 0 && !ids.has(element.attrs.id)) ids.set(element.attrs.id, index);
  });
  const resolve = (id, kinds) => {
    const index = ids.get(id);
    return index !== void 0 && kinds.includes(elements[index].tag) ? index : -1;
  };
  const nodes = elements.map((element, index) => {
    const kind = element.tag, attrs = element.attrs;
    const node = { kind, children: Object.freeze(children[index]) };
    const presentation2 = style(attrs, resolve);
    if (Object.keys(presentation2).length) node.style = presentation2;
    const geometry = {};
    for (const name of fields2[kind] ?? []) if (attrs[name] !== void 0) {
      const values = lengths2(attrs[name], kind === "text" || kind === "tspan");
      if (values && (!["width", "height", "r", "rx", "ry"].includes(name) || values[0][0] >= 0)) geometry[name] = values;
    }
    if (Object.keys(geometry).length) node.lengths = Object.freeze(geometry);
    if (attrs.transform !== void 0) node.transform = userRaycastSVGTransform(attrs.transform) ?? invalid4();
    if (kind === "path" || kind === "polyline" || kind === "polygon") {
      const data = kind === "path" ? attrs.d ?? "" : attrs.points?.trim() ? `M${attrs.points}${kind === "polygon" ? "z" : ""}` : "";
      node.path = userRaycastSVGPath(data) ?? invalid4();
    }
    if (kind === "svg" || kind === "symbol") {
      if (attrs.viewBox !== void 0) {
        const values = attrs.viewBox.trim().split(/[\t\n\r ,]+/).map(Number);
        if (values.length !== 4 || !values.every((value) => Number.isFinite(value) && Math.abs(value) <= 1e9) || !userRaycastSVGViewport(attrs.viewBox, 1, 1)) invalid4();
        node.viewBox = Object.freeze(values);
      }
      node.aspect = aspect(attrs.preserveAspectRatio);
    } else if (kind === "image") {
      node.aspect = aspect(attrs.preserveAspectRatio);
      const image = userRaycastMenuImageData(attrs.href ?? attrs["xlink:href"], 4096);
      if (image) node.image = Object.freeze(image);
    }
    if (kind === "use") node.link = resolve((attrs.href ?? attrs["xlink:href"])?.slice(1) ?? "", graphics);
    if (kind === "linearGradient" || kind === "radialGradient") {
      node.units = units(attrs.gradientUnits, "objectBoundingBox");
      if (attrs.gradientTransform !== void 0) node.gradientTransform = userRaycastSVGTransform(attrs.gradientTransform) ?? invalid4();
    }
    if (kind === "stop") node.offset = userRaycastSVGOpacity(attrs.offset ?? "0") ?? 0;
    if (kind === "clipPath") node.units = units(attrs.clipPathUnits, "userSpaceOnUse");
    if (kind === "mask") {
      node.units = units(attrs.maskUnits, "objectBoundingBox");
      node.contentUnits = units(attrs.maskContentUnits, "userSpaceOnUse");
    }
    return Object.freeze(node);
  });
  const model = Object.freeze({ version: 1, nodes: Object.freeze(nodes), work: drawingWork(nodes) });
  if (Buffer.byteLength(JSON.stringify(model)) > 65536) invalid4();
  return model;
}

// ../../../../../../projects/tockteam/src/user-raycast-menu-artwork.ts
function imageData2(source, mode) {
  const raster = userRaycastMenuImageData(source);
  if (raster) return raster;
  if (typeof source !== "string" || !/^data:image\/svg\+xml[;,]/i.test(source)) return;
  try {
    const model = userRaycastSVGModel(source, userRaycastImageThemePalette({ mode, skinId: null, revision: 1 }));
    const needsUnits = model.nodes.some((node) => node.children.some((child) => typeof child === "string" && child.startsWith("\uFEFF")));
    const wire = JSON.stringify(needsUnits ? { ...model, version: 2, nodes: model.nodes.map((node) => ({
      ...node,
      children: node.children.map((child) => typeof child === "string" && child.startsWith("\uFEFF") ? { utf16: Array.from({ length: child.length }, (_, index) => child.charCodeAt(index)) } : child)
    })) } : model);
    if (Buffer.byteLength(wire) > 65536) return;
    return { encoded: `data:application/vnd.tockteam.svg+json;base64,${Buffer.from(wire).toString("base64")}`, pixels: model.work.pixels, orientation: 1 };
  } catch {
    return;
  }
}
function createUserRaycastMenuArtwork() {
  let pixels = 0, bytes = 0;
  return (props) => {
    if (!hasUserRaycastItemIcon(props)) return null;
    const result = {};
    for (const [field, key, rendering, mode, orientation2] of [
      ["iconLight", "light", "templateLight", "iconRenderingLight", "orientationLight"],
      ["iconDark", "dark", "templateDark", "iconRenderingDark", "orientationDark"],
      ["iconFallbackLight", "fallbackLight", "fallbackTemplateLight", "iconFallbackRenderingLight", "fallbackOrientationLight"],
      ["iconFallbackDark", "fallbackDark", "fallbackTemplateDark", "iconFallbackRenderingDark", "fallbackOrientationDark"]
    ]) {
      const value = imageData2(props[field], key === "light" || key === "fallbackLight" ? "light" : "dark");
      const admitted = value && pixels + value.pixels <= 1024 * 1024 && bytes + value.encoded.length <= 256 * 1024;
      if (admitted) {
        pixels += value.pixels;
        bytes += value.encoded.length;
      }
      result[key] = admitted ? value.encoded : "";
      result[orientation2] = admitted ? value.orientation : 1;
      result[rendering] = Boolean(admitted && props[mode] === "template");
    }
    for (const mode of ["light", "dark"]) {
      result[mode === "light" ? "tintLight" : "tintDark"] = typeof props.iconTintLight === "string" ? userRaycastImageTint({ light: props.iconTintLight, dark: String(props.iconTintDark), adjustContrast: props.iconTintAdjustContrast === true }, { mode, skinId: null, revision: 1 }) : "";
    }
    result.mask = String(props.iconMask ?? "");
    return Object.freeze(result);
  };
}

// ../../../../../../projects/tockteam/src/user-raycast-desktop-menu.ts
function prepare(model, keys) {
  const cachedKeys = /* @__PURE__ */ new Map();
  let count = 0;
  const retain = (rows) => rows.map((row) => {
    const eventId = row.eventId ? `action-${count++}` : "", key = keys.get(row.eventId);
    if (eventId && key) cachedKeys.set(eventId, key);
    return { ...row, eventId, children: retain(row.children) };
  });
  return { model: { ...model, generation: randomUUID(), loading: false, busy: false, placeholder: false, rows: retain(model.rows) }, keys: cachedKeys, waiting: [], failed: false };
}
var symbol = (value) => {
  if (value == null || value === "") return "";
  const result = userRaycastMenuSymbol(value);
  if (result !== void 0) return result;
  throw new Error("This menu icon is unsupported; use a supported named symbol.");
};
function project(root, image) {
  const menu = root.children[0];
  if (!menu) return;
  const artwork = createUserRaycastMenuArtwork(), buttonArtwork = artwork(menu.props);
  const visit = (nodes) => nodes.flatMap((node) => {
    const { type, props } = node, children = visit(node.children);
    const row = {
      kind: type === "raycast-menu-separator" ? "separator" : type === "raycast-menu-submenu" ? "submenu" : type === "raycast-menu-section" ? "heading" : "item",
      title: String(props.title ?? ""),
      subtitle: String(props.subtitle ?? ""),
      tooltip: String(props.tooltip ?? ""),
      symbol: symbol(props.icon),
      artwork: artwork(props),
      alternate: props.isAlternate === true,
      eventId: String(props.actionEventId ?? ""),
      key: "",
      modifiers: 0,
      children: type === "raycast-menu-submenu" ? children : []
    };
    if (props.shortcut != null && props.shortcut !== "null") {
      const shortcut = userRaycastShortcut(props.shortcut, false);
      if (!shortcut) throw new Error("This menu shortcut is unsupported.");
      row.key = shortcut.key;
      row.modifiers = shortcut.modifiers;
    }
    return type === "raycast-menu-section" ? children.length ? [...row.title ? [row] : [], ...children] : [] : [row];
  });
  return {
    generation: randomUUID(),
    title: String(menu.props.title ?? ""),
    tooltip: String(menu.props.tooltip ?? ""),
    symbol: symbol(menu.props.icon),
    artwork: buttonArtwork,
    image,
    loading: menu.props.isLoading === true,
    busy: false,
    placeholder: false,
    rows: visit(menu.children)
  };
}
function createUserRaycastDesktopMenu(options) {
  let native, cleanupPending = false;
  let nativeIdentity, trackingOpen = false;
  let current, prepared;
  let published, reopenHint = false, hintShown = false;
  let cold;
  const pending = [];
  const report = (error) => {
    try {
      options.onError(error instanceof Error ? error : new Error("Menu action failed"));
    } catch {
    }
  };
  const fail = (error) => {
    try {
      close();
    } catch {
    }
    ;
    report(error);
  };
  const publish = () => {
    const model = prepared && current?.model?.loading ? prepared.model : current?.model ?? cold?.model;
    if (!native || !model) return;
    const rows = reopenHint ? [{ kind: "item", title: "Reopen the Menu", subtitle: "", tooltip: "Menu content changed. Reopen the menu and try again.", symbol: "", artwork: null, alternate: false, key: "", modifiers: 0, eventId: "", children: [] }] : model.rows;
    const wire = JSON.stringify({ ...model, rows, busy: pending.length + (prepared?.waiting.length ?? 0) >= USER_RAYCAST_MENU_ACTION_LIMIT });
    if (wire !== published) {
      native.update(wire);
      published = wire;
    }
  };
  const changed = () => {
    if (prepared) {
      prepared.waiting.length = 0;
      prepared.failed = true;
    }
    reopenHint = true;
    hintShown = false;
    publish();
    report(new Error("Menu content changed. Reopen the menu and try again."));
  };
  const dispatch = (captured, eventId, clickType) => {
    const action = { sessionId: captured.sessionId, revision: captured.revision, eventId };
    pending.push(action);
    try {
      publish();
      const result = options.send(captured.owner, { ...action, kind: "menuAction", clickType });
      Promise.resolve(result).catch((error) => {
        if (pending.includes(action)) fail(error);
      });
    } catch (error) {
      fail(error);
    }
  };
  const flushPrepared = () => {
    const captured = current, cached = prepared;
    if (!captured?.model || !cached?.waiting.length || cached.failed) return;
    const fresh = new Map([...captured.keys].map(([eventId, key]) => [key, eventId]));
    if (!captured.model.loading && cached.waiting.some((action) => !fresh.has(action.key))) {
      changed();
      return;
    }
    const missing = cached.waiting.findIndex((action) => !fresh.has(action.key));
    const waiting = cached.waiting.splice(0, missing < 0 ? cached.waiting.length : missing);
    for (const action of waiting) {
      if (current !== captured || cleanupPending) break;
      dispatch(captured, fresh.get(action.key), action.clickType);
    }
  };
  const endTracking = () => {
    if (!trackingOpen) return;
    trackingOpen = false;
    try {
      if (current) options.onTracking?.(current.owner, current.sessionId, false);
    } catch (error) {
      report(error);
    }
  };
  const openCold = () => {
    if (cold && !cold.starting) {
      const identity2 = nativeIdentity;
      const captured = cold, opening = { controller: new AbortController(), committed: false };
      captured.starting = true;
      captured.opening = opening;
      const failed = (error) => {
        if (cold !== captured || nativeIdentity !== identity2 || captured.opening !== opening) return;
        delete captured.opening;
        captured.starting = false;
        if (prepared) prepared.waiting.length = 0;
        try {
          publish();
        } catch (error2) {
          fail(error2);
          return;
        }
        if (!opening.controller.signal.aborted && !(error instanceof UserRaycastCommandLaunchError && error.code === "cancelled")) report(error);
      };
      try {
        if (!captured.open) throw new Error("Saved menu launch is unavailable");
        Promise.resolve(captured.open({ signal: opening.controller.signal, commit: () => {
          opening.committed = true;
        } })).catch(failed);
      } catch (error) {
        failed(error);
      }
    }
  };
  const tracking = (identity2, open) => {
    if (identity2 !== nativeIdentity || !(current?.model ?? cold?.model) || cleanupPending || typeof open !== "boolean") return;
    if (trackingOpen === open) return;
    trackingOpen = open;
    if (open && reopenHint) hintShown = true;
    if (current) {
      try {
        options.onTracking?.(current.owner, current.sessionId, open);
        if (!open && reopenHint && hintShown) {
          reopenHint = false;
          prepared = void 0;
        }
        publish();
      } catch (error) {
        fail(error);
      }
    } else if (!open && cold?.opening && !cold.opening.committed && !prepared?.waiting.length) {
      const opening = cold.opening;
      delete cold.opening;
      cold.starting = false;
      opening.controller.abort();
    } else if (open) openCold();
  };
  const click = (generation, eventId, clickType) => {
    try {
      const captured = current;
      if (cleanupPending || reopenHint || pending.length + (prepared?.waiting.length ?? 0) >= USER_RAYCAST_MENU_ACTION_LIMIT || clickType !== "left-click" && clickType !== "right-click") return;
      const owned = (rows) => rows.some((row) => row.kind === "item" && row.eventId !== "" && row.eventId === eventId || owned(row.children));
      if (prepared?.model.generation === generation && owned(prepared.model.rows) && !prepared.failed) {
        const key = prepared.keys.get(eventId);
        if (!key) {
          changed();
          return;
        }
        prepared.waiting.push({ key, clickType });
        publish();
        if (current) flushPrepared();
        else openCold();
      } else if (captured?.model?.generation === generation && owned(captured.model.rows)) dispatch(captured, eventId, clickType);
    } catch (error) {
      fail(error);
    }
  };
  const close = (sessionId) => {
    if (sessionId !== void 0 && current?.sessionId !== sessionId) return;
    pending.length = 0;
    prepared = void 0;
    reopenHint = false;
    hintShown = false;
    published = void 0;
    const opening = cold?.opening;
    cold = void 0;
    opening?.controller.abort();
    nativeIdentity = void 0;
    if (current) delete current.model;
    endTracking();
    cleanupPending = native !== void 0;
    native?.close();
    native = void 0;
    current = void 0;
    cleanupPending = false;
  };
  const ensureNative = () => {
    if (!native) {
      published = void 0;
      const identity2 = {};
      nativeIdentity = identity2;
      native = options.createNative(click, (open) => tracking(identity2, open));
    }
  };
  const placeholder = () => [{ kind: "item", title: "Loading\u2026", subtitle: "", tooltip: "", symbol: "", artwork: null, alternate: false, key: "", modifiers: 0, eventId: "", children: [] }];
  return { close, get sessionId() {
    return current?.sessionId;
  }, suspend: (sessionId, open) => {
    if (current?.sessionId !== sessionId) return;
    if (cleanupPending || trackingOpen || pending.length) throw new Error("Native menu is not idle");
    const previous = current.model, keys = current.keys;
    current = void 0;
    if (previous && native) {
      prepared = prepare(previous, keys);
      cold = { model: prepared.model, starting: false, open };
      publish();
    }
  }, restore: (button) => {
    if (cleanupPending || native || current || cold) throw new Error("Native menu is already owned or awaiting cleanup");
    const root = { type: "root", props: {}, children: [{ type: "raycast-menu-bar", props: button, children: [] }] };
    if (!isUserRaycastMenuTree(root)) throw new Error("Invalid saved menu projection");
    const icon = options.icon();
    if (!validMenuIcon(icon)) throw new Error("Approved menu icon is invalid");
    const model = project(root, icon.toString("base64"));
    model.placeholder = true;
    model.rows = placeholder();
    cold = { model, starting: false, ...options.open ? { open: options.open } : {} };
    ensureNative();
    publish();
  }, accept: (owner, message) => {
    if (message.type !== "ready" && message.type !== "patch") {
      if (!current || current.sessionId !== message.sessionId || current.extensionId !== message.extensionId || current.owner.webContentsId !== owner.webContentsId) return;
      if (message.type === "error") {
        close(message.sessionId);
        return;
      }
      const action = pending[0];
      if (message.type === "outcome" && action?.sessionId === message.sessionId && action.revision === message.revision && action.eventId === message.eventId) {
        pending.shift();
        publish();
      }
      return;
    }
    if (cleanupPending) throw new Error("Native menu cleanup is pending");
    if (!Number.isSafeInteger(owner.webContentsId) || !message.sessionId || message.sessionId.length > 128 || !Number.isSafeInteger(message.revision) || message.revision < 0 || !isUserRaycastMenuTree(message.root)) throw new Error("Invalid native menu projection");
    if (current && (current.sessionId !== message.sessionId || current.extensionId !== message.extensionId || current.owner.webContentsId !== owner.webContentsId)) throw new Error("Another native menu is still active");
    if (current && message.revision <= current.revision) return;
    let image = current?.model?.image ?? cold?.model.image ?? "";
    if (!image && message.root.children.length) {
      const icon = options.icon();
      if (!validMenuIcon(icon)) throw new Error("Approved menu icon is invalid");
      image = icon.toString("base64");
    }
    const model = project(message.root, image);
    if (model?.loading && current?.model && !current.model.loading && !reopenHint) prepared = prepare(current.model, current.keys);
    const wasCold = cold !== void 0;
    if (!model) cold?.opening?.controller.abort();
    if (cold?.opening && !cold.opening.committed) cold.opening.controller.abort();
    cold = void 0;
    current = { owner: Object.freeze({ ...owner }), sessionId: message.sessionId, extensionId: message.extensionId, revision: message.revision, keys: userRaycastMenuActionKeys(message.root), ...model ? { model } : {} };
    if (!model) {
      prepared = void 0;
      reopenHint = false;
      published = void 0;
      nativeIdentity = void 0;
      endTracking();
      cleanupPending = native !== void 0;
      native?.close();
      native = void 0;
      cleanupPending = false;
    } else {
      ensureNative();
      publish();
      if (wasCold && trackingOpen) options.onTracking?.(current.owner, current.sessionId, true);
      flushPrepared();
    }
  } };
}

// entry.mjs
var config = { "moduleRoot": "/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-f601b738-ba9a-4a47-aee4-97f457beaeef.noindex", "executable": "/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app/Contents/MacOS/TockTeam Desktop", "packagedNativePath": "/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node", "icon": { "path": "/Users/taowang/projects/tockteam/assets/icon.png", "bytes": 23740, "sha256": "6d71ab68d14fa45a73cf454bb23fc42dd7779101a56edf9ce7e18d7b44d0bd69", "identity": { "dev": "16777234", "ino": "1959487", "uid": "501", "mode": "33188", "size": "23740", "mtimeNs": "1788196337884621632", "ctimeNs": "1788196337884621632" } }, "addons": { "control": { "path": "/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-native-tail-content-four-arm-probe-addons-01.noindex-unMjm5/control/menu-native.node", "bytes": 611616, "sha256": "374c4e19fa41fe0f218f9e557d5c710a03797afd92ed7867ae1a9c9301576c5f", "identity": { "dev": "16777234", "ino": "536643018", "uid": "501", "mode": "33261", "size": "611616", "mtimeNs": "1794140876568186059", "ctimeNs": "1794140876568237516" }, "className": "TockTeamNativeTailFourArmControl", "omitTitle": 0, "omitImage": 0 }, "title-only": { "path": "/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-native-tail-content-four-arm-probe-addons-01.noindex-unMjm5/title-only/menu-native.node", "bytes": 611728, "sha256": "a58fea426f6f98d3af897e7ef61d1d54016ce32e9bf137cf4de0bff23c60625a", "identity": { "dev": "16777234", "ino": "536643028", "uid": "501", "mode": "33261", "size": "611728", "mtimeNs": "1794140879578332014", "ctimeNs": "1794140879578386138" }, "className": "TockTeamNativeTailFourArmTitleOnly", "omitTitle": 0, "omitImage": 1 }, "image-only": { "path": "/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-native-tail-content-four-arm-probe-addons-01.noindex-unMjm5/image-only/menu-native.node", "bytes": 611728, "sha256": "889d99bc5b4cd3a7f68acddcb4418782868a964d9dbeedc7a37386c5c7719a0a", "identity": { "dev": "16777234", "ino": "536643036", "uid": "501", "mode": "33261", "size": "611728", "mtimeNs": "1794140882643580186", "ctimeNs": "1794140882643636852" }, "className": "TockTeamNativeTailFourArmImageOnly", "omitTitle": 1, "omitImage": 0 }, "blank": { "path": "/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-native-tail-content-four-arm-probe-addons-01.noindex-unMjm5/blank/menu-native.node", "bytes": 611520, "sha256": "72ff005a5ecd01f3b3aaf2fef9464f24e1e1ec956d7eb17ebce9afa86fcc98e5", "identity": { "dev": "16777234", "ino": "536643043", "uid": "501", "mode": "33261", "size": "611520", "mtimeNs": "1794140885541392791", "ctimeNs": "1794140885541447457" }, "className": "TockTeamNativeTailFourArmBlank", "omitTitle": 1, "omitImage": 1 } }, "expectedWires": [["Saved benchmark-005", "5d1cc911241a897051c4c90b01786d2e663ab507e02141636925af17cfb196d3"], ["Saved benchmark-062", "18c4072a93862bfe98fc88f09b19aa78c0b3f19c44d37e0d6951519bf98852db"], ["Saved benchmark-027", "285ec3c0ff1e89be6ca3adb37268461f05efc6bda075dd7e5124293d946fba6b"], ["Saved benchmark-006", "677cb01797c3468014c40a00526375a3eb8b0f9e82ba17d7721047248b2ab844"], ["Saved benchmark-016", "cd73f2cc6254a46866d8339bc81c3d8bb6bbd037721c008c13a076189855804e"], ["Saved benchmark-034", "0bf17546c293685f9978cf8d8b05e0307222cfea36f56525eebbed2ce8004f80"], ["Saved benchmark-059", "631007a773faa33c6c3cc48f17400f1be9b8fb08587923efac533ee87ddf67bd"], ["Saved benchmark-057", "552fc7bf458b71520828b94ac01e35357deb237d76718fc8e9db5ab5e2c856e5"], ["Saved benchmark-047", "3e74bb31284b99c1eae457d3f7dfc12a98b2ebee96afb5c769b323f74e8312ad"], ["Saved benchmark-051", "98e7c422265ba4e2331d8d1f1d738d7db54643476849fbea6856304c1cb4e20c"], ["Saved benchmark-003", "9fb06a2abff3fa5f84772e479a6ee040bedee1cc320fa00ac6a8dafdbd1c58ac"], ["Saved benchmark-040", "8f0381e11282738724594cfc69abfa7a7b4ef0ed8580e01e25b6cc464ae8e3d7"], ["Saved benchmark-028", "79cb42ed0534eb2e6ec7b504e438ecd1ab3b1bd4de7d0e00bb8f8a178bef6941"], ["Saved benchmark-036", "36096fcda4bf28d99d3566c095e13baeef172b1994ad4877c7e7a9cc2837996c"], ["Saved benchmark-007", "47145b4b88c9bd8659a3c2f5957773142bb939e96bed734c50592469740f27b1"], ["Saved benchmark-063", "984519847a58d2fa16a5db7b6e82d7c0eb7ed3d0166fe1525048173017ae0ac2"], ["Saved benchmark-046", "55d54a81694a184c6bc10bba251469d7d929376b113938ba64505fe2bc93e818"], ["Saved benchmark-043", "bfaffd123a4bcb490a25178ed6727e1ad1d0594e828b663309307d293a10e0f2"], ["Saved benchmark-018", "73170c167b6a367402d47f903fde397c851632864851b35eb7e2f9517b1cee83"], ["Saved benchmark-041", "6fc2f0909cdb3840445a8651c44cf379abcfd66543f637ee24180579da49d4b9"], ["Saved benchmark-030", "a9e3402c56be5393b2721e3f13d300d0c2fce79dbf5f59e1e2cfe995fa9dee58"], ["Saved benchmark-035", "281fb696b6e685ba95d4e41f2ed02912b0ad7628ed3268f1989a4bc00322d50d"], ["Saved benchmark-009", "87050778a5768633f3214b6deee077174f41a713fe73282f2d8bc62b55483df4"], ["Saved benchmark-021", "b6c4ce697856318f05c87e583280f12803cf629c8ea013131eb6416d1106e409"], ["Saved benchmark-012", "31abea8c0e2fa5dea751fb874e701f6e1bf2bd3a338577656e1dd0942288b934"], ["Saved benchmark-017", "d2e67afc2aeb80eee8047671063073130b269ad45f228199f61cb40686c21e7e"], ["Saved benchmark-058", "6a5f8af98e927f372ed3e3ab6882f61d69a08e76c32429a900fbf43fce90033f"], ["Saved benchmark-037", "b5ba3009ed7a19b2b9ef2d051125626eed1adde36332842d215f7b84fbe26d4b"], ["Saved benchmark-026", "aa7cffefda31fd29423ee390b2efaa222cd181230f247c10968d750e2a0b78f8"], ["Saved benchmark-008", "d368be80c2a2d3fe0fae8c818cc430af3f0dd75c801d09272d6143a7661e01c4"], ["Saved benchmark-000", "84d745b13ccaa6672034821b607759217c8c5f3d48c318dac124eb27c9fae6a8"], ["Saved benchmark-049", "ffa14e7f5196de1d4d6d704385fea0b751a7962a3fc872789f4eaa2082175b7f"], ["Saved benchmark-045", "0a732be828122e6317bb84c5f2c976488a7efa587b7d7b18c823cf6e94ad8d74"], ["Saved benchmark-056", "38c42b425b9cd6bf1135e91d8cfaf7e0fbdcdd156cece9817aba5bdc6d99550e"], ["Saved benchmark-038", "32feb91f4e25acf2f240bd55f3f7498fc681689e83ee40f9dee17da024320f2e"], ["Saved benchmark-004", "0b317610b79c420326f9dda95353f48bdfba98737d12a45036fc4b6f97122333"], ["Saved benchmark-032", "a39c099df03ac658bef01db1367d48201a563bb912d9444fd9dcd2b320084fa5"], ["Saved benchmark-033", "c35fd9a4aaff59c4f45f4b8846f8731774973443797cd2c268616d4129d2c52e"], ["Saved benchmark-019", "90a517cae659518c7350bb565aeab33698b84d61a2cda355b3a9f6f5e5a7e8d7"], ["Saved benchmark-023", "11cd6127a1f85234698ee1f0724dcf83ce839db1020b0040fc60a54091fbc549"], ["Saved benchmark-029", "d6b0c2b0f846b7f0080a8a1f36cdd4343707ea5450de063069dc4966a0c6160c"], ["Saved benchmark-048", "c91f19d3e84fc2212c8b037c6f478422fe619b2888e315f971147119155570e2"], ["Saved benchmark-050", "443b3ea209656107699176dd72f5e1ced3c0e87a122104502d8db9303a366e88"], ["Saved benchmark-001", "37383d504b80e0ed51258039f1a212d3ac4e7c10329e1152c92315eb20dd4fad"], ["Saved benchmark-025", "701dcdd4f41fd6af9b9665bb7b12ba75d77cb124cd6b660d3d8af729fec39eaa"], ["Saved benchmark-011", "2f68b989be501b7f8f41b1fb62486420f051fd345c0c68b50c1d69dc3b17c4b2"], ["Saved benchmark-054", "8b3340fe0d60e5c5ea2dc88fd6da4c5e151f8e4c8fa064802b6238a377bd1666"], ["Saved benchmark-060", "d8862dc758baa0c37e940e6c30f8c6d716c637bda52080fcd1a9875bb9592150"], ["Saved benchmark-061", "b57ce424fe0c8954fb92a0ad193c7b2466e5b9d4b8be3f0da34475724bf174a0"], ["Saved benchmark-022", "b78f8157d83892a1e0a9f68f3df1484f5420ac606e625acd5d33f8cdfdc95589"], ["Saved benchmark-042", "31583d98f49b96a4d88d548d0014aa0309ee9568cce1e434ca1ae1a8bfff303f"], ["Saved benchmark-055", "9e8d56572b245327843879fb797feb20eaacd64edabea0c256964db534e22107"], ["Saved benchmark-010", "b513722049464bdc99c15afbed10c533196b0690b513a78bc2d3cc1e48af44e7"], ["Saved benchmark-020", "91d4e96f66e253e842d4f90b5559734e45ce4f7e352834511fe0de8b2908dc81"], ["Saved benchmark-015", "8b68d880afed81b56a51079a8ad8508c500f194d1c48ad624b7693ec78e2467d"], ["Saved benchmark-044", "8fa6c9f597c026c17b89bc7dcfb75707b97f52346a54922176fe8e33db771397"], ["Saved benchmark-053", "d4633114c02f10ae2f9fd0cbf6d860d17d532dc6fa648b166dae7813d1c15a9f"], ["Saved benchmark-024", "768368eebe7a1f875043a01b06d279e86bbfa6f3942a6f30498084e4a2e1aaca"], ["Saved benchmark-013", "c8b8971b0363afbc104934c78b19e74d3bf3403ca80029b00bdb931ecfd830a3"], ["Saved benchmark-052", "a8ab85802604411dc7cb6e63bcd8182404db34a7d5b13c1ae1c07130400f9e62"], ["Saved benchmark-039", "1a38250f907fbf9cf2304beb4299753fe1db597a2c9aab14318619195236dc71"], ["Saved benchmark-014", "c4e7abed28f062cd04cafb1e18cad5a91cc4a896479ff4083aab9c031e85a6cf"], ["Saved benchmark-002", "184641b1f7af961007f7ab02e0618c0ac06ec0dba63b579a9316d18b68f7e020"], ["Saved benchmark-031", "b044ff424ed6b35751fec80d25e182ae26548a96b2c72fdb4045fb78b9580478"]], "priorReadbacksSha256": "e3c61d97eed6a7b365ac7c98d4070ba895bbf9bcf385cf9d03c9eed63ea09e34", "order": ["control", "title-only", "blank", "image-only", "title-only", "image-only", "control", "blank", "image-only", "blank", "title-only", "control", "blank", "control", "image-only", "title-only"] };
var hash = (bytes) => createHash2("sha256").update(bytes).digest("hex");
var stable = (stat) => Object.fromEntries(["dev", "ino", "uid", "mode", "size", "mtimeNs", "ctimeNs"].map((key) => [key, String(stat[key])]));
var loader = createRequire(import.meta.url);
function pinnedFile(pin, limit) {
  assert.ok(pin.bytes > 0 && pin.bytes <= limit);
  assert.equal(realpathSync(pin.path), pin.path);
  assert.deepEqual(stable(lstatSync(pin.path, { bigint: true })), pin.identity);
  const fd = openSync(pin.path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd, { bigint: true });
    assert.ok(stat.isFile() && stat.nlink === 1n);
    assert.deepEqual(stable(stat), pin.identity);
    const bytes = readFileSync(fd);
    assert.equal(bytes.length, pin.bytes);
    assert.equal(hash(bytes), pin.sha256);
    assert.deepEqual(stable(fstatSync(fd, { bigint: true })), pin.identity);
    assert.deepEqual(stable(lstatSync(pin.path, { bigint: true })), pin.identity);
    return bytes;
  } finally {
    closeSync(fd);
  }
}
var phase = async (pass, mode, binding, icon, current) => {
  const { omitTitle, omitImage } = config.addons[mode];
  await settle(250);
  await turn();
  assert.equal(current(), true);
  const entries = [];
  const callbacks = { click: 0, tracking: 0, open: 0, send: 0 };
  const now = () => performance.now();
  let began, published, observed, nativeRows, closeMs, firstError, throughWindowCpuMs;
  const closedRows = [], closeErrors = [];
  try {
    began = now();
    const cpuAtStart = process.threadCpuUsage();
    for (const [title] of config.expectedWires) {
      const entry = { closeAttempts: 0 };
      entries.push(entry);
      entry.menu = createUserRaycastDesktopMenu({
        icon: () => icon,
        createNative(click, tracking) {
          entry.native = binding.create(
            (...args) => {
              callbacks.click++;
              click(...args);
            },
            (...args) => {
              callbacks.tracking++;
              tracking(...args);
            }
          );
          return {
            update(wire) {
              assert.equal(entry.wire, void 0, "Only one cold update");
              entry.native.update(wire);
              entry.wire = wire;
            },
            close() {
              entry.closeAttempts++;
              entry.native.close();
            }
          };
        },
        async open() {
          callbacks.open++;
          throw Error("The cold test cannot open a command");
        },
        send() {
          callbacks.send++;
          throw Error("The cold test cannot dispatch an action");
        },
        onTracking() {
          throw Error("The cold test cannot open a menu");
        },
        onError(error) {
          firstError ??= error;
        }
      });
      entry.menu.restore({ title, tooltip: "Saved Menu Help", icon: "Circle" });
      if (firstError) throw firstError;
    }
    published = now();
    observed = await observeSavedMenuLiveWindow({
      publishedAt: published,
      now,
      nextTurn: turn,
      delay: settle,
      sampleCpu: () => process.threadCpuUsage(),
      ensureCurrent: () => assert.equal(current(), true),
      durationMs: 500,
      stepMs: 8
    });
    const usedCpu = process.threadCpuUsage(cpuAtStart);
    throughWindowCpuMs = (usedCpu.user + usedCpu.system) / 1e3;
    assert.equal(current(), true);
    assert.equal(entries.filter((entry) => entry.native && entry.wire && entry.closeAttempts === 0).length, 64);
    nativeRows = entries.map((entry) => JSON.parse(entry.native.inspectColdStatusItem()));
  } finally {
    const closeStarted = now();
    for (const entry of entries) {
      try {
        entry.menu?.close();
      } catch (error) {
        closeErrors.push(error);
      }
    }
    closeMs = now() - closeStarted;
    for (const { native } of entries) if (native) {
      try {
        closedRows.push(JSON.parse(native.inspectColdStatusItem()));
      } catch (error) {
        closeErrors.push(error);
      }
    }
    await turn();
    if (closeErrors.length) throw new AggregateError(closeErrors, "Cold probe teardown failed");
  }
  assert.equal(entries.length, 64);
  assert.equal(closedRows.length, 64);
  for (const [index, entry] of entries.entries()) {
    const { generation, ...snapshot } = JSON.parse(entry.wire);
    assert.match(generation, /^[0-9a-f-]{36}$/u);
    assert.deepEqual([snapshot.title, hash(JSON.stringify(snapshot))], config.expectedWires[index]);
    assert.equal(entry.closeAttempts, 1);
    assert.deepEqual(closedRows[index], { closed: true, released: true });
    const row = nativeRows[index];
    assert.equal(row.title, omitTitle ? "" : snapshot.title);
    if (omitImage) assert.equal(row.image, null);
    else assert.ok(Array.isArray(row.image) && row.image.length === 3 && row.image[0] > 0 && row.image[1] > 0 && typeof row.image[2] === "boolean");
    assert.equal(row.tooltip, snapshot.tooltip);
    assert.equal(row.closed, false);
    assert.equal(row.enabled, true);
    assert.ok(Number.isFinite(row.length) && row.length >= 24 && row.length <= 240);
    assert.deepEqual(row.rows, [["Loading\u2026", false, false, "", false]]);
    assert.ok(Number.isInteger(row.imagePosition) && Number.isInteger(row.lineBreak));
  }
  assert.deepEqual(callbacks, { click: 0, tracking: 0, open: 0, send: 0 });
  const publicationMs = published - began;
  const throughFirstTickMs = publicationMs + observed.firstTickMs;
  const longestGapThroughWindowMs = Math.max(throughFirstTickMs, observed.maxLaterGap?.durationMs ?? 0);
  const result = {
    pass,
    mode,
    publicationMs,
    throughFirstTickMs,
    longestGapThroughWindowMs,
    throughWindowCpuMs,
    observation: observed,
    closeMs,
    count: entries.length,
    matchingWires: entries.length,
    closed: closedRows.length,
    callbacks
  };
  for (const key of ["publicationMs", "throughFirstTickMs", "longestGapThroughWindowMs", "throughWindowCpuMs", "closeMs"])
    assert.ok(Number.isFinite(result[key]) && result[key] >= 0);
  return { result, nativeRows };
};
async function runSavedMenuRestore(root, nativePath, nativeImage, current) {
  assert.equal(root, config.moduleRoot);
  assert.equal(process.type, "browser");
  assert.equal(process.arch, "arm64");
  assert.equal(process.execPath, config.executable);
  assert.equal(nativePath, config.packagedNativePath);
  assert.equal(config.expectedWires.length, 64);
  const icon = nativeImage.createFromBuffer(pinnedFile(config.icon, 65536)).resize({ width: 36, height: 36 });
  assert.equal(icon.isEmpty(), false);
  const iconPng = icon.toPNG();
  const bindings = Object.fromEntries(Object.entries(config.addons).map(([mode, pin]) => {
    pinnedFile(pin, 8 * 1024 * 1024);
    const binding = loader(pin.path);
    pinnedFile(pin, 8 * 1024 * 1024);
    assert.equal(binding.abiVersion, 6);
    assert.equal(typeof binding.create, "function");
    return [mode, binding];
  }));
  const passes = [];
  const order = config.order;
  for (const [index, mode] of order.entries()) {
    assert.equal(current(), true);
    passes.push(await phase(index + 1, mode, bindings[mode], iconPng, current));
  }
  const baseline = passes[0].nativeRows;
  for (const { result, nativeRows } of passes) {
    const { omitTitle, omitImage } = config.addons[result.mode];
    assert.deepEqual(nativeRows, baseline.map((row) => ({
      ...row,
      title: omitTitle ? "" : row.title,
      image: omitImage ? null : row.image
    })), `Unexpected native status fields in pass ${result.pass} (${result.mode})`);
  }
  const readbackSha256 = hash(JSON.stringify(baseline));
  assert.equal(readbackSha256, config.priorReadbacksSha256);
  for (const pin of Object.values(config.addons)) pinnedFile(pin, 8 * 1024 * 1024);
  pinnedFile(config.icon, 65536);
  return {
    restored: true,
    mode: "cold-native-button-content-four-arm",
    metrics: passes.map((pass) => pass.result),
    readbacks: { count: passes.length * 64, matchStructure: true, fieldsMatchTreatment: true, controlMatchPrior: true, sha256: readbackSha256 },
    wires: config.expectedWires,
    noFullRosterAuthentication: true
  };
}
export {
  runSavedMenuRestore
};
