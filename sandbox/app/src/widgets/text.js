import * as Bloom from "../bloom.js"



export default class Text extends Bloom.Widget {
constructor() {
super('text');
this.setClasses("BLOOM-INTRINSIC", "b-text");
this.events = new Bloom.WidgetEventMap([]);
this.slot = new Bloom.Slot();

}

get interface () {
return {
};
}

build () {
const $ = this;
const w1 = new Bloom.Platform("p");
w1.appendChild(this.slot);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
super.build();
}
}
