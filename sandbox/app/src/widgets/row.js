import * as Bloom from "../bloom.js"



export default class Row extends Bloom.Widget {
constructor() {
super();
this.setClasses("BLOOM-INTRINSIC", "b-row");
this.events = new Bloom.EventMap([]);
this.slot = new Bloom.Slot();

}

get interface () {
return {
};
}

build () {
const $ = this;
const w1 = new Bloom.Platform("div");
w1.setAttribute("class", new Bloom.Derived(() => `row`));
w1.setAttribute("style", new Bloom.Derived(() => `display: flex;`));
w1.appendChild(this.slot);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
}
}
