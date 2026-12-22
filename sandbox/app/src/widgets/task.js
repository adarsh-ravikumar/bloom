import * as Bloom from "../bloom.js"

import Button from "@widgets/button.js"
import Row from "@widgets/row.js"


export default class Task extends Bloom.Widget {
constructor() {
super('task');
this.setClasses("BLOOM-INTRINSIC", "b-task");
this.name = new Bloom.State(undefined);
this.deleteItem = new Bloom.State(undefined);
this.status = new Bloom.State(undefined);
this.taskId = new Bloom.State(undefined);
this.toggleItem = new Bloom.State(undefined);
this.events = new Bloom.WidgetEventMap([]);

}

get interface () {
return {
name: this.name,
deleteItem: this.deleteItem,
status: this.status,
taskId: this.taskId,
toggleItem: this.toggleItem,
};
}

build () {
const $ = this;
const w1 = new Row();
w1.setAttribute("class", new Bloom.Derived(() => `task ${this.status.value == "done" ? "completed" : ""}`));
const w3 = w1.slot;
const w4 = new Button();
w4.setAttribute("class", new Bloom.Derived(() => `checkbox`));
$._cleanup.push(w4.events.on("click", (e) => {(
() => this.toggleItem.value(this.taskId.value)
)(e);
}));
const w6 = w4.slot;
const condition7 = new Bloom.Conditional();
condition7.case(new Bloom.Derived(() => this.status.value == "done"), (w7) => {
const w8 = new Bloom.Platform("span");
w8.setAttribute("class", new Bloom.Derived(() => `material-symbols-outlined`));
const w10 = new Bloom.Parts([`check_box`,]);
w8.appendChild(w10);
w8.build();
w7.appendChild(w8);
});
condition7.default((w11) => {
const w12 = new Bloom.Platform("span");
w12.setAttribute("class", new Bloom.Derived(() => `material-symbols-outlined`));
const w14 = new Bloom.Parts([`check_box_outline_blank`,]);
w12.appendChild(w14);
w12.build();
w11.appendChild(w12);
});
w6.appendChild(condition7);
condition7.update();
w4.build();
w3.appendChild(w4);
const w15 = new Bloom.Platform("span");
w15.setAttribute("class", new Bloom.Derived(() => `task-name`));
const w17 = new Bloom.Parts([new Bloom.Derived(() => `${this.name.value}`),]);
w15.appendChild(w17);
w15.build();
w3.appendChild(w15);
const w18 = new Button();
w18.setAttribute("class", new Bloom.Derived(() => `delete-button`));
$._cleanup.push(w18.events.on("click", (e) => {(
() => this.deleteItem.value(this.taskId.value)
)(e);
}));
const w20 = w18.slot;
const w21 = new Bloom.Platform("span");
w21.setAttribute("class", new Bloom.Derived(() => `material-symbols-outlined`));
const w23 = new Bloom.Parts([`close`,]);
w21.appendChild(w23);
w21.build();
w20.appendChild(w21);
w18.build();
w3.appendChild(w18);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
super.build();
}
}
