class State {
  _value = undefined;
  _subscribers = [];
  _destroyed = false;

  _proxyCache = new WeakMap();
  _rawCache = new WeakMap();

  // Mutation batching
  _mutationDepth = 0;
  _pendingNotification = false;

  // Cache instrumented array methods.
  _arrayMethodCache = new WeakMap();

  static ARRAY_MUTATORS = new Set([
    "copyWithin",
    "fill",
    "pop",
    "push",
    "reverse",
    "shift",
    "sort",
    "splice",
    "unshift"
  ]);

  constructor(init) {
    this._value = this._wrap(init);
  }

  _wrap(value) {
    if (value instanceof State) {
      value = value.value;
    }

    if (value === null || typeof value !== "object") {
      return value;
    }

    // Already a proxy owned by this State.
    if (this._rawCache.has(value)) {
      return value;
    }

    // Already wrapped by this State.
    if (this._proxyCache.has(value)) {
      return this._proxyCache.get(value);
    }

    const proxy = new Proxy(value, {
      get: (target, property, receiver) => {
        // Track dependencies on both direct and nested property reads.
        Derived.track(this);

        const result = Reflect.get(target, property, receiver);

        // Instrument native array-mutating methods.
        if (
          Array.isArray(target) &&
          typeof property === "string" &&
          State.ARRAY_MUTATORS.has(property) &&
          typeof result === "function"
        ) {
          let methods = this._arrayMethodCache.get(target);

          if (!methods) {
            methods = new Map();
            this._arrayMethodCache.set(target, methods);
          }

          if (methods.has(property)) {
            return methods.get(property);
          }

          const wrapped = (...args) => {
            this._beginMutation();

            try {
              return Reflect.apply(result, receiver, args);
            } finally {
              this._endMutation();
            }
          };

          methods.set(property, wrapped);

          return wrapped;
        }

        return this._wrap(result);
      },

      set: (target, property, value) => {
        const newValue = this._unwrap(value);
        const descriptor = Reflect.getOwnPropertyDescriptor(
          target,
          property
        );

        // Avoid unnecessary notifications for unchanged data properties.
        if (
          descriptor &&
          "value" in descriptor &&
          Object.is(descriptor.value, newValue)
        ) {
          return true;
        }

        const success = Reflect.set(
          target,
          property,
          newValue,
          target
        );

        if (success) {
          this._markChanged();
        }

        return success;
      },

      deleteProperty: (target, property) => {
        // Only notify when an own property actually exists.
        if (!Object.hasOwn(target, property)) {
          return true;
        }

        const success = Reflect.deleteProperty(target, property);

        if (success) {
          this._markChanged();
        }

        return success;
      },

      defineProperty: (target, property, descriptor) => {
        // Unwrap assigned values in property descriptors.
        if ("value" in descriptor) {
          descriptor = {
            ...descriptor,
            value: this._unwrap(descriptor.value)
          };
        }

        const success = Reflect.defineProperty(
          target,
          property,
          descriptor
        );

        if (success) {
          this._markChanged();
        }

        return success;
      }
    });

    this._proxyCache.set(value, proxy);
    this._rawCache.set(proxy, value);

    return proxy;
  }

  _unwrap(value) {
    return this._rawCache.get(value) ?? value;
  }

  // -------------------------
  // Mutation batching
  // -------------------------

  _beginMutation() {
    this._mutationDepth++;
  }

  _endMutation() {
    this._mutationDepth--;

    if (
      this._mutationDepth === 0 &&
      this._pendingNotification
    ) {
      this._pendingNotification = false;
      this._notify();
    }
  }

  _markChanged() {
    if (this._mutationDepth > 0) {
      this._pendingNotification = true;
    } else {
      this._notify();
    }
  }

  // -------------------------
  // State updates
  // -------------------------

  _notify() {
    if (this._destroyed) return;

    for (const subscriber of [...this._subscribers]) {
      subscriber(this._value);
    }
  }

  setState(value) {
    this.value = value instanceof State
      ? value.value
      : value;
  }

  get value() {
    Derived.track(this);
    return this._value;
  }

  set value(value) {
    const raw = this._unwrap(value);

    if (Object.is(raw, this._unwrap(this._value))) {
      return;
    }

    this._value = this._wrap(raw);
    this._markChanged();
  }

  // -------------------------
  // Subscriptions
  // -------------------------

  subscribe(subscriber) {
    if (this._destroyed) return;

    if (
      subscriber instanceof State &&
      subscriber._destroyed
    ) {
      return;
    }

    if (!this._subscribers.includes(subscriber)) {
      this._subscribers.push(subscriber);
    }
  }

  unsubscribe(subscriber) {
    const idx = this._subscribers.indexOf(subscriber);

    if (idx !== -1) {
      this._subscribers.splice(idx, 1);
    }
  }

  destroy() {
    if (this._destroyed) return;

    this._destroyed = true;
    this._subscribers.length = 0;
    this._pendingNotification = false;
  }
}
class Derived extends State {
  static _current;

  _states = new Set();
  _destroyed = false;

  constructor(callback) {
    super(undefined);

    this._callback = callback;
    this._onDelta = () => this.recompute();

    this.recompute();
  }

  recompute() {
    if (this._destroyed) return;

    // Remove stale dependencies.
    for (const state of this._states) {
      state.unsubscribe(this._onDelta);
    }

    this._states.clear();

    const previous = Derived._current;
    Derived._current = this;

    try {
      const value = this._callback();

      // Don't wrap values that are already reactive proxies
      // owned by another State.
      this._value = value;
    } finally {
      Derived._current = previous;
    }

    this._notify();
  }

  dependsOn(state) {
    if (this._states.has(state)) return;

    this._states.add(state);
    state.subscribe(this._onDelta);
  }

  static track(state) {
    const current = Derived._current;

    if (!current || current === state) return;

    current.dependsOn(state);
  }

  destroy() {
    if (this._destroyed) return;

    super.destroy();

    for (const state of this._states) {
      state.unsubscribe(this._onDelta);
    }

    this._states.clear();
  }
}

class EventMap {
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

  emit(event, e) {
    for (const listener of this._listeners[event])
      listener(e)
  }
}

class Widget {
  constructor(buildRoot = true) {
    this.slot = {};

    this._cleanup = [];
    this._children = [];
    this._destroyed = false;

    this._classes = new Map();
    this._classSubscriptions = new Map();
    this._classAttributeSource = Symbol("class-attribute");

    if (buildRoot) {
      this.root = document.createElement("div");
      this.setClasses("BLOOM-INTRINSIC", "widget");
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

class Slot extends Widget {
  constructor() {
    super();
    this.root.classList.add("slot");
  }
}

class Parts extends Widget {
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

class Platform extends Widget {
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

class BlockContainer extends Widget {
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

class Conditional extends Widget {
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

class Each extends Widget {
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
// bootstrap for testing purposes 
function bootstrap() {
  const b = new Todo();
  b.build();

  document.querySelector("#app").appendChild(b.root);
}
class Button extends Widget {
constructor() {
super();
this.setClasses("BLOOM-INTRINSIC", "b-button");
this.click = this.click.bind(this);
this.events = new EventMap(["click", ]);
this.slot = new Slot();

}
click(...params) {
const value = ((e) => {
    return e.button;
  }
)(...params);
this.events.emit("click", value);
return value;
}

get interface () {
return {
click: (...args) => this.click(...args),
};
}

build () {
const $ = this;
const w1 = new Platform("button");
$._cleanup.push(w1.events.on("click", (e) => {(
(e) => this.click(e)
)(e);
}));
w1.appendChild(this.slot);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
}
}
class Row extends Widget {
constructor() {
super();
this.setClasses("BLOOM-INTRINSIC", "b-row");
this.events = new EventMap([]);
this.slot = new Slot();

}

get interface () {
return {
};
}

build () {
const $ = this;
const w1 = new Platform("div");
w1.setAttribute("class", new Derived(() => `row`));
w1.setAttribute("style", new Derived(() => `display: flex;`));
w1.appendChild(this.slot);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
}
}
class Task extends Widget {
constructor() {
super();
this.setClasses("BLOOM-INTRINSIC", "b-task");
this.toggleItem = new State(undefined);
this.name = new State(undefined);
this.taskId = new State(undefined);
this.status = new State(undefined);
this.deleteItem = new State(undefined);
this.events = new EventMap([]);

}

get interface () {
return {
toggleItem: this.toggleItem,
name: this.name,
taskId: this.taskId,
status: this.status,
deleteItem: this.deleteItem,
};
}

build () {
const $ = this;
const w1 = new Row();
w1.setAttribute("class", new Derived(() => `task ${this.status.value == "done" ? "completed" : ""}`));
const w3 = w1.slot;
const w4 = new Button();
w4.setAttribute("class", new Derived(() => `checkbox`));
$._cleanup.push(w4.events.on("click", (e) => {(
() => this.toggleItem.value(this.taskId.value)
)(e);
}));
const w6 = w4.slot;
const condition7 = new Conditional();
condition7.case(new Derived(() => this.status.value == "done"), (w7) => {
const w8 = new Platform("span");
w8.setAttribute("class", new Derived(() => `material-symbols-outlined`));
const w10 = new Parts([`check_box`,]);
w8.appendChild(w10);
w8.build();
w7.appendChild(w8);
});
condition7.default((w11) => {
const w12 = new Platform("span");
w12.setAttribute("class", new Derived(() => `material-symbols-outlined`));
const w14 = new Parts([`check_box_outline_blank`,]);
w12.appendChild(w14);
w12.build();
w11.appendChild(w12);
});
w6.appendChild(condition7);
condition7.update();
w4.build();
w3.appendChild(w4);
const w15 = new Platform("span");
w15.setAttribute("class", new Derived(() => `task-name`));
const w17 = new Parts([new Derived(() => `${this.name.value}`),]);
w15.appendChild(w17);
w15.build();
w3.appendChild(w15);
const w18 = new Button();
w18.setAttribute("class", new Derived(() => `delete-button`));
$._cleanup.push(w18.events.on("click", (e) => {(
() => this.deleteItem.value(this.taskId.value)
)(e);
}));
const w20 = w18.slot;
const w21 = new Platform("span");
w21.setAttribute("class", new Derived(() => `material-symbols-outlined`));
const w23 = new Parts([`close`,]);
w21.appendChild(w23);
w21.build();
w20.appendChild(w21);
w18.build();
w3.appendChild(w18);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
}
}
class Column extends Widget {
constructor() {
super();
this.setClasses("BLOOM-INTRINSIC", "b-column");
this.events = new EventMap([]);
this.slot = new Slot();

}

get interface () {
return {
};
}

build () {
const $ = this;
const w1 = new Platform("div");
w1.setAttribute("class", new Derived(() => `column`));
w1.setAttribute("style", new Derived(() => `display: flex; flex-direction: column;`));
w1.appendChild(this.slot);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
}
}
class Text extends Widget {
constructor() {
super();
this.setClasses("BLOOM-INTRINSIC", "b-text");
this.events = new EventMap([]);
this.slot = new Slot();

}

get interface () {
return {
};
}

build () {
const $ = this;
const w1 = new Platform("p");
w1.appendChild(this.slot);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
}
}
class Input extends Widget {
constructor() {
super();
this.setClasses("BLOOM-INTRINSIC", "b-input");
this.change = this.change.bind(this);
this.clear = this.clear.bind(this);
this.inputField = undefined;
this.value = new State("");
this.events = new EventMap(["change", ]);

}
change(...params) {
const value = ((event) => {
    this.value.value = event.target.value;
  }
)(...params);
this.events.emit("change", value);
return value;
}
clear(){
    console.log("Clear command invoked!");
    this.value.value = "";
    console.log(this.inputField);
    this.inputField.value = "";
  }

get interface () {
return {
change: (...args) => this.change(...args),
clear: (...args) => this.clear(...args),
inputField: this.inputField,
value: this.value,
};
}

build () {
const $ = this;
const w1 = new Platform("input");
w1.templateId = "input_field";
$._cleanup.push(w1.events.on("change", (e) => {(
this.change
)(e);
}));
w1.setAttribute("type", new Derived(() => `text`));
w1.setAttribute("value", new Derived(() => this.value.value));
w1.build();
this.inputField = w1.interface;
this.appendChild(w1);

this.setRoot(w1);
}
}
class Todo extends Widget {
constructor() {
super();
this.setClasses("BLOOM-INTRINSIC", "b-todo");
this.deleteTask = this.deleteTask.bind(this);
this.toggleTask = this.toggleTask.bind(this);
this.items = new State([]);
this.addTask = this.addTask.bind(this);
this.taskInput = undefined;
this.task = undefined;
this.uuid4 = this.uuid4.bind(this);
this.events = new EventMap([]);

}
deleteTask(id){
    let index = this.items.value.findIndex(item => item.id == id);

    if (index != -1) {
      this.items.value.splice(index, 1);
    }
  }
toggleTask(id){
    let item = this.items.value.find(item => item.id == id);

    if (item) {
      item.status = item.status == "done" ? undefined : "done";
    }
  }
addTask(){
    if (!this.task.value.trim()) return;

    this.items.value.push({
      id: this.uuid4(),
      task: this.task.value.trim(),
      status: undefined
    });

    this.taskInput.clear();
  }
uuid4(){
    return Array.from(
      { length: 8 },
      () => Math.floor(Math.random() * 16).toString(16)
    ).join("");
  }

get interface () {
return {
taskInput: this.taskInput,
};
}

build () {
const $ = this;
const w1 = new Column();
w1.setAttribute("class", new Derived(() => `todo`));
const w3 = w1.slot;
const w4 = new Text();
w4.setAttribute("class", new Derived(() => `title`));
const w6 = w4.slot;
const w7 = new Parts([`Bloom To Do`,]);
w6.appendChild(w7);
w4.build();
w3.appendChild(w4);
const w8 = new Row();
w8.setAttribute("class", new Derived(() => `composer`));
const w10 = w8.slot;
const w11 = new Input();
w11.templateId = "task_input";
this.task = w11.value;
w11.build();
this.taskInput = w11.interface;
w10.appendChild(w11);
const w12 = new Button();
w12.setAttribute("class", new Derived(() => `add-button`));
$._cleanup.push(w12.events.on("click", (e) => {(
this.addTask
)(e);
}));
const w14 = w12.slot;
const w15 = new Platform("span");
w15.setAttribute("class", new Derived(() => `material-symbols-outlined`));
const w17 = new Parts([`add`,]);
w15.appendChild(w17);
w15.build();
w14.appendChild(w15);
w12.build();
w10.appendChild(w12);
w8.build();
w3.appendChild(w8);
const condition18 = new Conditional();
condition18.case(new Derived(() => this.items.value.length == 0), (w18) => {
const w19 = new Column();
w19.setAttribute("class", new Derived(() => `done`));
const w21 = w19.slot;
const w22 = new Text();
w22.setAttribute("class", new Derived(() => `title`));
const w24 = w22.slot;
const w25 = new Parts([`All done!`,]);
w24.appendChild(w25);
w22.build();
w21.appendChild(w22);
const w26 = new Text();
const w27 = w26.slot;
const w28 = new Parts([`You have no tasks to do`,]);
w27.appendChild(w28);
w26.build();
w21.appendChild(w26);
w19.build();
w18.appendChild(w19);
});
condition18.default((w29) => {
const w30 = new Column();
w30.setAttribute("class", new Derived(() => `task-list`));
const w32 = w30.slot;
const each33 = new Each((item) => item.value.id, new Derived(() => this.items.value), ($, item, w33) => {
const w34 = new Task();
w34.setAttribute("name", new Derived(() => item.value.task));
w34.setAttribute("status", new Derived(() => item.value.status));
w34.setAttribute("taskId", new Derived(() => item.value.id));
w34.setAttribute("deleteItem", new Derived(() => this.deleteTask));
w34.setAttribute("toggleItem", new Derived(() => this.toggleTask));
w34.build();
w33.appendChild(w34);
});
w32.appendChild(each33);
each33.update();
w30.build();
w29.appendChild(w30);
});
w3.appendChild(condition18);
condition18.update();
const w35 = new Column();
w35.setAttribute("class", new Derived(() => `summary`));
const w37 = w35.slot;
const w38 = new Text();
const w39 = w38.slot;
const w40 = new Parts([new Derived(() => `${this.items.value.filter(item => item.status == "done").length}`),`\n      out of `,new Derived(() => `${this.items.value.length}`),` task`,new Derived(() => `${this.items.value.length != 1 ? "s" : ""}`),` completed\n    `,]);
w39.appendChild(w40);
w38.build();
w37.appendChild(w38);
const w41 = new Text();
w41.setAttribute("class", new Derived(() => `hint`));
const w43 = w41.slot;
const w44 = new Parts([`\n      Small steps every day add up to something extraordinary.\n    `,]);
w43.appendChild(w44);
w41.build();
w37.appendChild(w41);
w35.build();
w3.appendChild(w35);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
}
}
const style = document.createElement('style');
style.textContent=`
  button {
    background: black;
    border: none;
    border-radius: 0.25rem;
    padding: 0.5rem 1rem;
    color: white;
    cursor: pointer;
    scale: 1;
    transition: all 0.2s ease;

    &:hover {
      scale: 1.05;
    }
  }


  .task {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 42px;
    padding: 0 10px;
    border: 1px solid #dedede;
    border-radius: 9px;
    background: white;
    transition: background 150ms ease;
  }

  .checkbox,
  .delete-button {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
  }

  .checkbox {
    color: #555;
    font-size: 18px;
  }

  .task-name {
    flex: 1;
    min-width: 0;
    font-size: 12px;
    overflow-wrap: anywhere;
  }

  .completed .task-name {
    color: #999;
    text-decoration: line-through;
  }

  .completed {
    background: #fafafa;
  }

  .delete-button {
    color: #777;
    font-size: 16px;
    opacity: 0.7;
  }

  .delete-button:hover {
    color: #d44;
    opacity: 1;
  }


  .todo {
    width: 100%;
    max-width: 440px;
    margin: 0 auto;
    padding: 32px 24px;
    font-family: Inter, sans-serif;
    color: #252525;
  }

  .title {
    font-size: 22px;
    font-weight: 650;
    margin: 0 0 22px;
  }

  .composer {
    display: flex;
    gap: 10px;
    margin-bottom: 18px;
  }

  .composer input {
    flex: 1;
    min-width: 0;
    border: 1px solid #dedede;
    border-radius: 9px;
    padding: 11px 13px;
    font-size: 13px;
    outline: none;
  }

  .composer input:focus {
    border-color: #999;
  }

  .add-button {
    width: 38px;
    height: 38px;
    border: none;
    border-radius: 9px;
    background: #303030;
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .task-list {
    display: flex;
    flex-direction: column;
    gap: 9px;
  }

  .summary {
    margin-top: 20px;
    font-size: 12px;
    color: #555;
  }

  .summary p {
    margin: 0 0 6px;
  }

  .hint {
    color: #999;
    font-size: 11px;
    line-height: 1.5;
  }

  .done {
    text-align: center;
    .title {
        margin-bottom: 5px;
    }
  }

`;
document.head.appendChild(style);