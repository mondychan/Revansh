// Only the call patterns used by the bundled TV client on older webOS engines.
(() => {
  if (!window.globalThis) window.globalThis = window;
  function add(target, name, method) {
    if (!target[name]) Object.defineProperty(target, name, { value: method, writable: true, configurable: true });
  }
  add(Array.prototype, "flat", function (depth = 1) {
    return depth <= 0
      ? this.slice()
      : this.reduce((out, item) => {
          if (Array.isArray(item)) for (const value of item.flat(depth - 1)) out.push(value);
          else out.push(item);
          return out;
        }, []);
  });
  add(Array.prototype, "flatMap", function (fn, ctx) {
    return this.map(fn, ctx).flat();
  });
  for (const type of [String, Array])
    add(type.prototype, "at", function (i) {
      return this[i < 0 ? this.length + i : i];
    });
  add(String.prototype, "replaceAll", function (from, to) {
    return this.split(from).join(to);
  });
  add(String.prototype, "matchAll", function* (pattern) {
    const re = new RegExp(pattern.source, pattern.flags);
    let match = re.exec(this);
    while (match) {
      yield match;
      if (!match[0]) re.lastIndex++;
      match = re.exec(this);
    }
  });
  add(Object, "fromEntries", (entries) => {
    const out = {};
    for (const [key, value] of entries)
      Object.defineProperty(out, key, { value, enumerable: true, writable: true, configurable: true });
    return out;
  });
  add(Object, "hasOwn", (obj, key) => Reflect.apply(Object.prototype.hasOwnProperty, obj, [key]));
  for (const type of [Element, DocumentFragment])
    add(type.prototype, "replaceChildren", function (...nodes) {
      this.textContent = "";
      this.append(...nodes);
    });
  add(
    Intl,
    "ListFormat",
    class {
      constructor(lang) {
        this.joiner = { cs: " a ", hr: " i " }[lang] || " and ";
      }
      format(items) {
        return items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + this.joiner + items.at(-1);
      }
    },
  );
  add(CanvasRenderingContext2D.prototype, "roundRect", function (x, y, w, h, r = 0) {
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    this.moveTo(x + radius, y);
    this.arcTo(x + w, y, x + w, y + h, radius);
    this.arcTo(x + w, y + h, x, y + h, radius);
    this.arcTo(x, y + h, x, y, radius);
    this.arcTo(x, y, x + w, y, radius);
    this.closePath();
  });
})();
