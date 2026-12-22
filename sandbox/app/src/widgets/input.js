import * as Bloom from "../bloom.js"



export default class Input extends Bloom.Widget {
constructor() {
super('input');
this.setClasses("BLOOM-INTRINSIC", "b-input");
this.change = this.change.bind(this);
this.value = new Bloom.State("");
this.clear = this.clear.bind(this);
this.inputField = undefined; // WIDGET BINDING
this.events = new Bloom.WidgetEventMap(["change", ]);

}
change(...params) {
const value = ((event) => {
    this.value.value = event.target.value;
  }
)(...params);
this.events.emit(this.id, "change", value);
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
value: this.value,
clear: (...args) => this.clear(...args),
inputField: this.inputField,
};
}

build () {
const $ = this;
const w1 = new Bloom.Platform("input");
w1.templateId = "input_field";
$._cleanup.push(w1.events.on("change", (e) => {(
this.change
)(e);
}));
w1.setAttribute("type", new Bloom.Derived(() => `text`));
w1.setAttribute("value", new Bloom.Derived(() => this.value.value));
w1.build();
this.inputField = w1.interface;
this.appendChild(w1);

this.setRoot(w1);
super.build();
}
}
