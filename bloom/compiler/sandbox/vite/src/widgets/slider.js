import * as Bloom from "../bloom.js"



export default class Slider extends Bloom.Widget {
constructor() {
super();
this.setClasses("BLOOM-INTRINSIC", "b-slider");
this.value = new Bloom.State(0);
this.max = new Bloom.State(undefined);
this.step = new Bloom.State(undefined);
this.change = this.change.bind(this);
this.min = new Bloom.State(undefined);
this.events = new Bloom.EventMap(["change", ]);

}
change(...params) {
const value = ((event) => {
    this.value.value = event.target.value;
  }
)(...params);
this.events.emit("change", value);
return value;
}

get interface () {
return {
value: this.value,
max: this.max,
step: this.step,
change: (...args) => this.change(...args),
min: this.min,
};
}

build () {
const $ = this;
const w1 = new Bloom.Platform("input");
w1.setAttribute("type", new Bloom.Derived(() => `range`));
w1.setAttribute("min", new Bloom.Derived(() => this.min.value));
w1.setAttribute("max", new Bloom.Derived(() => this.max.value));
w1.setAttribute("step", new Bloom.Derived(() => this.step.value));
w1.setAttribute("value", new Bloom.Derived(() => this.value.value));
$._cleanup.push(w1.events.on("input", (e) => {(
this.change
)(e);
}));
w1.build();
this.appendChild(w1);

this.setRoot(w1);
}
}
