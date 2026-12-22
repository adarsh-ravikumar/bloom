import * as Bloom from "../bloom.js"



export default class Row extends Bloom.Widget {
constructor() {
super('row');
this.setClasses("BLOOM-INTRINSIC", "b-row");
this.gap = new Bloom.State("");
this.events = new Bloom.WidgetEventMap([]);
this.slot = new Bloom.Slot();

}

get interface () {
return {
gap: this.gap,
};
}

build () {
const $ = this;
const w1 = new Bloom.Platform("div");
w1.setAttribute("class", new Bloom.Derived(() => `row`));
w1.setAttribute("style", new Bloom.Derived(() => `display: flex; gap: ${this.gap.value}`));
w1.appendChild(this.slot);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
super.build();
}
}
