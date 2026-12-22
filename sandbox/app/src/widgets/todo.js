import * as Bloom from "../bloom.js"

import Input from "@widgets/input.js"
import Slider from "@widgets/slider.js"
import Text from "@widgets/text.js"
import Row from "@widgets/row.js"
import Button from "@widgets/button.js"
import Task from "@widgets/task.js"
import Column from "@widgets/column.js"


export default class Todo extends Bloom.Widget {
constructor() {
super('todo');
this.setClasses("BLOOM-INTRINSIC", "b-todo");
this.addTask = this.addTask.bind(this);
this.toggleTask = this.toggleTask.bind(this);
this.uuid4 = this.uuid4.bind(this);
this.sliderStep = new Bloom.State(1);
this.items = new Bloom.State([]);
this.taskInput = undefined; // WIDGET BINDING
this.mySlider = undefined; // WIDGET BINDING
this.sliderMax = new Bloom.State(100);
this.task = new Bloom.State(undefined); // STATE PROXY
this.sliderVal = new Bloom.State(0);
this.deleteTask = this.deleteTask.bind(this);
this.sliderMin = new Bloom.State(0);
this.events = new Bloom.WidgetEventMap([]);

}
addTask(){
    if (!this.task.value.trim()) return;

    this.items.value.push({
      id: this.uuid4(),
      task: this.task.value.trim(),
      status: undefined
    });

    this.taskInput.clear();
  }
toggleTask(id){
    let item = this.items.value.find(item => item.id == id);

    if (item) {
      item.status = item.status == "done" ? undefined : "done";
    }
  }
uuid4(){
    return Array.from(
      { length: 8 },
      () => Math.floor(Math.random() * 16).toString(16)
    ).join("");
  }
deleteTask(id){
    let index = this.items.value.findIndex(item => item.id == id);

    if (index != -1) {
      this.items.value.splice(index, 1);
    }
  }

get interface () {
return {
taskInput: this.taskInput,
mySlider: this.mySlider,
};
}

build () {
const $ = this;
const w1 = new Column();
w1.setAttribute("class", new Bloom.Derived(() => `todo`));
const w3 = w1.slot;
const w4 = new Text();
w4.setAttribute("class", new Bloom.Derived(() => `title`));
const w6 = w4.slot;
const w7 = new Bloom.Parts([`Bloom To Do`,]);
w6.appendChild(w7);
w4.build();
w3.appendChild(w4);
const w8 = new Slider();
w8.templateId = "my_slider";
w8.setAttribute("min", new Bloom.Derived(() => this.sliderMin.value));
w8.setAttribute("max", new Bloom.Derived(() => this.sliderMax.value));
w8.setAttribute("step", new Bloom.Derived(() => this.sliderStep.value));
w8.value = new Bloom.Derived({
get: () => this.sliderVal.value,
set: value => this.sliderVal.value = value
});
w8.build();
this.mySlider = w8.interface;
w3.appendChild(w8);
const w9 = new Text();
const w10 = w9.slot;
const w11 = new Bloom.Parts([`Min: `,new Bloom.Derived(() => `${this.sliderMin.value}`),` | Max: `,new Bloom.Derived(() => `${this.sliderMax.value}`),` | Step: `,new Bloom.Derived(() => `${this.sliderStep.value}`),]);
w10.appendChild(w11);
w9.build();
w3.appendChild(w9);
const w12 = new Text();
const w13 = w12.slot;
const w14 = new Bloom.Parts([new Bloom.Derived(() => `${this.sliderVal.value}`),]);
w13.appendChild(w14);
w12.build();
w3.appendChild(w12);
const w15 = new Row();
w15.setAttribute("class", new Bloom.Derived(() => `composer`));
const w17 = w15.slot;
const w18 = new Input();
w18.templateId = "task_input";
w18.value = new Bloom.Derived({
get: () => this.task.value,
set: value => this.task.value = value
});
w18.value.value = new Bloom.Derived(() => ``);
w18.build();
this.taskInput = w18.interface;
w17.appendChild(w18);
const w20 = new Button();
w20.setAttribute("class", new Bloom.Derived(() => `add-button`));
$._cleanup.push(w20.events.on("click", (e) => {(
this.addTask
)(e);
}));
const w22 = w20.slot;
const w23 = new Bloom.Platform("span");
w23.setAttribute("class", new Bloom.Derived(() => `material-symbols-outlined`));
const w25 = new Bloom.Parts([`add`,]);
w23.appendChild(w25);
w23.build();
w22.appendChild(w23);
w20.build();
w17.appendChild(w20);
w15.build();
w3.appendChild(w15);
const condition26 = new Bloom.Conditional();
condition26.case(new Bloom.Derived(() => this.items.value.length == 0), (w26) => {
const w27 = new Column();
w27.setAttribute("class", new Bloom.Derived(() => `done`));
const w29 = w27.slot;
const w30 = new Text();
w30.setAttribute("class", new Bloom.Derived(() => `title`));
const w32 = w30.slot;
const w33 = new Bloom.Parts([`All done!`,]);
w32.appendChild(w33);
w30.build();
w29.appendChild(w30);
const w34 = new Text();
const w35 = w34.slot;
const w36 = new Bloom.Parts([`You have no tasks to do`,]);
w35.appendChild(w36);
w34.build();
w29.appendChild(w34);
w27.build();
w26.appendChild(w27);
});
condition26.default((w37) => {
const w38 = new Column();
w38.setAttribute("class", new Bloom.Derived(() => `task-list`));
const w40 = w38.slot;
const each41 = new Bloom.Each((item) => item.value.id, new Bloom.Derived(() => this.items.value), ($, item, w41) => {
const w42 = new Task();
w42.setAttribute("name", new Bloom.Derived(() => item.value.task));
w42.setAttribute("status", new Bloom.Derived(() => item.value.status));
w42.setAttribute("taskId", new Bloom.Derived(() => item.value.id));
w42.setAttribute("deleteItem", new Bloom.Derived(() => this.deleteTask));
w42.setAttribute("toggleItem", new Bloom.Derived(() => this.toggleTask));
w42.build();
w41.appendChild(w42);
});
w40.appendChild(each41);
each41.update();
w38.build();
w37.appendChild(w38);
});
w3.appendChild(condition26);
condition26.update();
const w43 = new Column();
w43.setAttribute("class", new Bloom.Derived(() => `summary`));
const w45 = w43.slot;
const w46 = new Text();
const w47 = w46.slot;
const w48 = new Bloom.Parts([new Bloom.Derived(() => `${this.items.value.filter(item => item.status == "done").length}`),`\n      out of `,new Bloom.Derived(() => `${this.items.value.length}`),` task`,new Bloom.Derived(() => `${this.items.value.length != 1 ? "s" : ""}`),` completed\n    `,]);
w47.appendChild(w48);
w46.build();
w45.appendChild(w46);
const w49 = new Text();
w49.setAttribute("class", new Bloom.Derived(() => `hint`));
const w51 = w49.slot;
const w52 = new Bloom.Parts([`\n      Small steps every day add up to something extraordinary.\n    `,]);
w51.appendChild(w52);
w49.build();
w45.appendChild(w49);
w43.build();
w3.appendChild(w43);
w1.build();
this.appendChild(w1);

this.setRoot(w1);
super.build();
}
}
