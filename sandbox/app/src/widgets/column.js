import * as Bloom from "../bloom.js"



export default class Column extends Bloom.Widget {
constructor() {
super('column');
this.setClasses("BLOOM-INTRINSIC", "b-column");
this.events = new Bloom.WidgetEventMap([]);
this.slot = new Bloom.Slot();

}

get interface () {
return {
};
}

build () {
const $ = this;
const w1 = new Bloom.Platform("div");
w1.setAttribute("class", new Bloom.Derived(() => `column`));
w1.setAttribute("style", new Bloom.Derived(() => `display: flex; flex-direction: column;`));
w1.appendChild(this.slot);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
super.build();
}
}
