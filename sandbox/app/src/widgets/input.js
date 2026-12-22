import * as Bloom from "../bloom.js"



export default class Input extends Bloom.Widget {
constructor() {
super('input');
this.setClasses("BLOOM-INTRINSIC", "b-input");
this.inputField = undefined; // WIDGET BINDING
this.clear = this.clear.bind(this);
this.change = this.change.bind(this);
this.value = new Bloom.State("");
this.events = new Bloom.WidgetEventMap(["change", ]);

}
clear(){
    console.log("Clear command invoked!");
    this.value.value = "";
    console.log(this.inputField);
    this.inputField.value = "";
  }
change(...params) {
const value = ((event) => {
    this.value.value = event.target.value;
  }
)(...params);
this.events.emit(this.id, "change", value);
return value;
}

get interface () {
return {
inputField: this.inputField,
clear: (...args) => this.clear(...args),
change: (...args) => this.change(...args),
value: this.value,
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
