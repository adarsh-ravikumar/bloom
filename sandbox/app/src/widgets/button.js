import * as Bloom from "../bloom.js"



export default class Button extends Bloom.Widget {
constructor() {
super('button');
this.setClasses("BLOOM-INTRINSIC", "b-button");
this.click = this.click.bind(this);
this.events = new Bloom.WidgetEventMap(["click", ]);
this.slot = new Bloom.Slot();

}
click(...params) {
const value = ((e) => {
    return e.button;
  }
)(...params);
this.events.emit(this.id, "click", value);
return value;
}

get interface () {
return {
click: (...args) => this.click(...args),
};
}

build () {
const $ = this;
const w1 = new Bloom.Platform("button");
$._cleanup.push(w1.events.on("click", (e) => {(
(e) => this.click(e)
)(e);
}));
w1.appendChild(this.slot);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
super.build();
}
}
