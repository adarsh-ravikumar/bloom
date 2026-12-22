import * as Bloom from "../bloom.js"

import Text from "@widgets/text.js"
import Row from "@widgets/row.js"


export default class Slider extends Bloom.Widget {
constructor() {
super('slider');
this.setClasses("BLOOM-INTRINSIC", "b-slider");
this.value = new Bloom.State(0);
this.min = new Bloom.State(0.0);
this.change = this.change.bind(this);
this.step = new Bloom.State(1.0);
this.max = new Bloom.State(100.0);
this.events = new Bloom.WidgetEventMap(["change", ]);
this.slot = new Bloom.Slot();

}
change(...params) {
const value = ((event) => {
    this.value.value = parseFloat(event.target.value);
    return {
      min: this.min.value, max: this.max.value, step: this.step.value, value: this.value.value
    }
  }
)(...params);
this.events.emit(this.id, "change", value);
return value;
}

get interface () {
return {
value: this.value,
min: this.min,
change: (...args) => this.change(...args),
step: this.step,
max: this.max,
};
}

build () {
const $ = this;
const w1 = new Row();
w1.setAttribute("gap", new Bloom.Derived(() => `2rem`));
const w3 = w1.slot;
const w4 = new Text();
const w5 = w4.slot;
w5.appendChild(this.slot);
w4.build();
w3.appendChild(w4);
const w7 = new Row();
w7.setAttribute("gap", new Bloom.Derived(() => `1rem`));
const w9 = w7.slot;
const w10 = new Bloom.Platform("input");
w10.setAttribute("type", new Bloom.Derived(() => `range`));
w10.setAttribute("min", new Bloom.Derived(() => this.min.value));
w10.setAttribute("max", new Bloom.Derived(() => this.max.value));
w10.setAttribute("step", new Bloom.Derived(() => this.step.value));
w10.setAttribute("value", new Bloom.Derived(() => this.value.value));
$._cleanup.push(w10.events.on("input", (e) => {(
this.change
)(e);
}));
w10.build();
w9.appendChild(w10);
const w12 = new Text();
const w13 = w12.slot;
const w14 = new Bloom.Parts([new Bloom.Derived(() => `${this.value.value}`),`%`,]);
w13.appendChild(w14);
w12.build();
w9.appendChild(w12);
w7.build();
w3.appendChild(w7);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
super.build();
}
}
