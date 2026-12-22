import {
  ref,
  computed,
  effect,
  stop,
  toRaw
} from "@vue/reactivity";
import { BloomRuntime } from "./runtime";

function unwrap(value) {
  return value instanceof State ? value.value : value;
}

function traverse(value, seen = new WeakSet()) {
  if (value === null || typeof value !== "object") {
    return value;
  }

  const raw = toRaw(value);

  if (seen.has(raw)) return value;
  seen.add(raw);

  if (value instanceof Map) {
    value.forEach((v, k) => {
      traverse(k, seen);
      traverse(v, seen);
    });
  } else if (value instanceof Set) {
    value.forEach(v => traverse(v, seen));
  } else if (
    Array.isArray(value) ||
    Object.getPrototypeOf(value) === Object.prototype ||
    Object.getPrototypeOf(value) === null
  ) {
    for (const key of Reflect.ownKeys(value)) {
      traverse(value[key], seen);
    }
  }

  return value;
}

export class State {
  _ref;
  _subscriptions = new Map();
  _destroyed = false;

  constructor(init) {
    this._ref = ref(unwrap(init));
  }

  get value() {
    return this._ref.value;
  }

  set value(value) {
    if (this._destroyed) return;
    this._ref.value = unwrap(value);
  }

  setState(value) {
    this.value = value;
  }

  subscribe(subscriber) {
    if (
      this._destroyed ||
      typeof subscriber !== "function" ||
      this._subscriptions.has(subscriber)
    ) {
      return;
    }

    let initialized = false;

    const runner = effect(() => {
      const value = this.value;
      traverse(value);

      if (initialized && !this._destroyed) {
        subscriber(value);
      }

      initialized = true;
    });

    this._subscriptions.set(subscriber, runner);
  }

  unsubscribe(subscriber) {
    const runner = this._subscriptions.get(subscriber);

    if (!runner) return;

    stop(runner);
    this._subscriptions.delete(subscriber);
  }

  destroy() {
    if (this._destroyed) return;

    this._destroyed = true;

    for (const runner of this._subscriptions.values()) {
      stop(runner);
    }

    this._subscriptions.clear();
  }
}

export class Derived extends State {
  _computed;

  constructor(options) {
    super(undefined);

    if (typeof options === "function") {
      this._computed = computed(options);
    } else {
      this._computed = computed({
        get: options.get,
        set: options.set ?? (() => {
          throw new TypeError("Derived value is read-only");
        })
      });
    }
  }

  get value() {
    return this._computed.value;
  }

  set value(value) {
    this._computed.value = value;
  }

  setState(value) {
    this.value = value;
  }
}

export class EventMap {
  _listeners = {};

  constructor(events) {
    this._events = events;
    for (const event of this._events)
      this._listeners[event] = [];
  }

  on(event, listener) {
    this._listeners[event].push(listener)

    return () => {
      let idx = this._listeners[event].indexOf(listener);

      if (idx !== -1) {
        this._listeners[event].splice(idx, 1);
      }
    }
  }

  emit(source, event, e) {
    for (const listener of this._listeners[event])
      listener(e)
  }
}

export class PanelEventMap extends EventMap {
  constructor(events) {
    super(events);
  }

  emit(source, event, e) {
    super.emit(source, event, e);
    BloomRuntime.emitEvent(event, source, e)
  }
}

export class WidgetEventMap extends EventMap {
  constructor(events) {
    super(events);
  }
};

function uuid4() {
  return Array.from(
    { length: 8 },
    () => Math.floor(Math.random() * 16).toString(16)
  ).join("");
}

export class Widget {
  constructor(type, buildRoot = true) {
    this.id = uuid4();

    this.type = type;

    this.slot = {};

    this._cleanup = [];
    this._children = [];
    this._destroyed = false;

    this._classes = new Map();
    this._classSubscriptions = new Map();
    this._classAttributeSource = Symbol("class-attribute");

    if (buildRoot) {
      this.root = document.createElement("div");
      this.setClasses("BLOOM-ENTITY-TYPE", "widget");
      this.setClasses("BLOOM-ENTITY-ID", this.id);
    }
  }

  appendChild(child) {
    this.root.appendChild(child.root)
    this._children.push(child);
  }

  setClasses(source, value) {
    this._classes.set(
      source,
      new Set(value.split(/\s+/).filter(Boolean))
    );

    this.syncClasses();
  }

  syncClasses() {
    const classes = new Set();

    for (const contribution of this._classes.values()) {
      for (const cls of contribution) {
        classes.add(cls);
      }
    }

    this.root.className = [...classes].join(" ");
  }

  setClassAttribute(value) {
    const source = this._classAttributeSource;

    if (this._classSubscriptions.has(source)) {
      this._classSubscriptions.get(source)();
      this._classSubscriptions.delete(source);
    }

    if (value instanceof State) {
      const update = (v) => this.setClasses(source, v);

      update(value.value);
      value.subscribe(update);

      const cleanup = () => value.unsubscribe(update);
      this._classSubscriptions.set(source, cleanup);
      this._cleanup.push(cleanup);
    } else {
      this.setClasses(source, value);
    }
  }

  setRoot(widget) {
    for (const [source, classes] of widget._classes) {
      this._classes.set(source, classes);
    }

    widget._classes = this._classes;

    this.root = widget.root;
    this.syncClasses();
  }

  setAttribute(attribute, value) {
    if (attribute == "class") {
      this.setClassAttribute(value);
    } else {
      this[attribute] = value;
    }
  }

  build() { }

  logicalDestroy() {
    if (this._destroyed) {
      return;
    }

    this._destroyed = true;

    for (const child of this._children) {
      child.logicalDestroy();
    }

    for (const cleanup of this._cleanup) {
      cleanup();
    }

    this.slot = {};
    this._children.length = 0;
    this._cleanup.length = 0;
  }
}

export class Panel extends Widget {
  constructor(type) {
    super(type, false);
    this.root = document.createElement("div");
    this.setClasses("BLOOM-ENTITY-TYPE", "panel");
    this.panelCreated = false;
  }

  invoke(commandName, data) {
    const method = this[commandName];

    if (typeof method === "function") {
      method(data);
    }
  }

  build() {
    if (!this.panelCreated) {
      this.panelCreated = true;
      BloomRuntime.registerPanel(this);
    }
  }
}

export class Slot extends Widget {
  constructor() {
    super();
    this.root.classList.add("slot");
  }
}

export class Parts extends Widget {
  constructor(parts) {
    super(false);
    this.root = document.createDocumentFragment();

    parts.forEach((part) => {
      let item = document.createTextNode("");

      if (part instanceof State) {
        item.textContent = part.value;

        const update = (v) => {
          item.textContent = v;
        };

        part.subscribe(update);

        this._cleanup.push(() => {
          part.unsubscribe(update);
        });
      } else {
        item.textContent = part;
      }

      this.root.appendChild(item);
    })
  }
}

export class Platform extends Widget {
  constructor(tagName) {
    super(false);
    this.root = document.createElement(tagName);
    this.slot = this;
  }

  // hacky fix :salute
  get events() {
    return this;
  }

  get interface() {
    return this.root;
  }

  on(ename, on) {
    this.root.addEventListener(ename, on);

    return () => {
      this.root.removeEventListener(ename, on);
    }
  }

  setAttribute(attribute, value) {
    if (attribute == "class") {
      this.setClassAttribute(value);
    } else {
      if (value instanceof State) {
        this.root.setAttribute(attribute, value.value);

        const update = (v) => {
          this.root.setAttribute(attribute, v);
        };
        value.subscribe(update)

        this._cleanup.push(() => {
          value.unsubscribe(update);
        })
      } else {
        this.root.setAttribute(attribute, value);
      }
    }
  }
}

export class BlockContainer extends Widget {
  constructor() {
    super();
    this.root.classList.add("block");
    this._destroyed = true;
    this.factory = undefined;
  }

  instantiate(factory) {
    if (!this._destroyed) {
      return;
    }

    this._destroyed = false;
    this.root.replaceChildren();

    this.factory = factory;

    if (this.factory) {
      this.factory(this);
    }
  }
}

export class Conditional extends Widget {
  constructor() {
    super(false);

    this.factories = [];
    this.defaultFactory = undefined;
    this.conditions = [];
    this.active = undefined;

    this.container = new BlockContainer();
    this.root = this.container.root;
  }

  case(condition, factory) {
    if (condition instanceof State) {
      const update = () => this.update();
      condition.subscribe(update)
      this._cleanup.push(() => {
        condition.unsubscribe(update);
        condition.destroy();
      })
    }

    this.conditions.push(condition);
    this.factories.push(factory);
  }

  default(factory) {
    this.defaultFactory = factory;
  }

  update() {
    let selected = -1;
    for (let i = 0; i < this.conditions.length; i++) {
      const condition = this.conditions[i];

      if (condition instanceof State ? condition.value : condition) {
        selected = i;
        break;
      }
    }

    if (selected === this.active)
      return;

    const factory =
      (selected === -1)
        ? this.defaultFactory
        : this.factories[selected];

    this.active = selected;

    this.container.logicalDestroy();
    this.container.instantiate(factory)
  }
}

export class Each extends Widget {
  constructor(key, iterable, factory) {
    super(false);

    this.iterable = iterable;
    this.factory = factory;

    this.reconcile = key === undefined ? "index" : "key";
    this.key = key;
    this.instances = new Map();

    if (this.iterable instanceof State) {
      const update = () => this.update();
      this.iterable.subscribe(update);

      this._cleanup.push(() => {
        this.iterable.unsubscribe(update);
      });
    }

    this.container = new BlockContainer();
    this.root = this.container.root;
  }

  createInstance(item) {
    const block = new BlockContainer();
    const context = new State(item);

    block.context = context;

    block.instantiate((root) => {
      this.factory(this, context, root);
    });

    return block;
  }

  indexReconcilation() {
    const newMap = new Map();

    const iterable = this.iterable instanceof State
      ? this.iterable.value
      : this.iterable;

    for (let i = 0; i < iterable.length; i++) {
      const item = iterable[i];
      const existing = this.instances.get(i);

      if (existing) {
        newMap.set(i, existing);
      } else {
        const instance = this.createInstance(item);
        newMap.set(i, instance);
      }
    }

    for (const [index, instance] of this.instances) {
      if (!newMap.has(index)) {
        instance.logicalDestroy();
      }
    }

    this.instances = newMap;

    let index = 0;

    for (const instance of this.instances.values()) {
      const current = this.container.root.children[index];

      if (current !== instance.root) {
        this.container.root.insertBefore(instance.root, current ?? null);
      }

      index++;
    }
  }

  keyReconcilation() {
    const newMap = new Map();

    const iterable = this.iterable instanceof State
      ? this.iterable.value
      : this.iterable;

    for (const item of iterable) {
      const key = this.key({ value: item });

      if (newMap.has(key)) {
        this.container.root.replaceChildren();
        // TODO: handle runtime errors thrown by bloom
        throw new Error(`Duplicate key in each block: ${key}`);
      }

      const existing = this.instances.get(key);

      if (existing) {
        existing.context.value = item;
        newMap.set(key, existing);
      } else {
        const instance = this.createInstance(item);
        newMap.set(key, instance);
      }
    }

    // Destroy instances that no longer exist.
    for (const [key, instance] of this.instances) {
      if (!newMap.has(key)) {
        instance.logicalDestroy();
        instance.root.remove();
      }
    }

    this.instances = newMap;

    // Reorder only nodes that are actually out of position.
    let index = 0;

    for (const instance of this.instances.values()) {
      const current = this.container.root.children[index];

      if (current !== instance.root) {
        this.container.root.insertBefore(
          instance.root,
          current ?? null
        );
      }

      index++;
    }
  }

  update() {
    if (this.reconcile === "index") {
      this.indexReconcilation();
    } else {
      this.keyReconcilation();
    }
  }
}
