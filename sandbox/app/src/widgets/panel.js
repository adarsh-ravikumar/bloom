import * as Bloom from "../bloom.js"



export default class Panel extends Bloom.Widget {
constructor() {
super();
this.setClasses("BLOOM-INTRINSIC", "b-panel");
this.dockable = new Bloom.State(false);
this.floatable = new Bloom.State(false);
this.events = new Bloom.EventMap([]);
this.slot = new Bloom.Slot();

}

get interface () {
return {
dockable: this.dockable,
floatable: this.floatable,
};
}

build () {
const $ = this;
const w1 = new Bloom.Platform("div");
w1.setAttribute("class", new Bloom.Derived(() => `panel`));
w1.appendChild(this.slot);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
}
}
