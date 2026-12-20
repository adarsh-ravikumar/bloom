import * as Bloom from "../bloom.js"

import Text from "@widgets/text.js"
import Column from "@widgets/column.js"
import Row from "@widgets/row.js"
import Slider from "@widgets/slider.js"
import Button from "@widgets/button.js"


export default class Inspector extends Bloom.Panel {
constructor() {
super();
this.setClasses("BLOOM-INTRINSIC", "b-inspector");
this.scale = new Bloom.State(undefined);
this.exportImage = this.exportImage.bind(this);
this.contrast_slider = undefined; // WIDGET BINDING
this.format = new Bloom.State(undefined);
this.saturation_slider = undefined; // WIDGET BINDING
this.ccw = undefined; // WIDGET BINDING
this.cw = undefined; // WIDGET BINDING
this.hue_slider = undefined; // WIDGET BINDING
this.contrast = new Bloom.State(0);
this.brightness = new Bloom.State(0);
this.brightness_slider = undefined; // WIDGET BINDING
this.saturation = new Bloom.State(0);
this.hue = new Bloom.State(0);
this.ccwClick = this.ccwClick.bind(this);
this.cwClick = this.cwClick.bind(this);
this.events = new Bloom.EventMap(["export_image", "ccw_click", "cw_click", ]);

}
exportImage(...params) {
const value = (() => {
    return {
        format: this.format.value, scale: this.scale.value
    };
  }
)(...params);
this.events.emit("export_image", value);
return value;
}
ccwClick(e) {
this.events.emit("ccw_click", e);
return e;
}
cwClick(e) {
this.events.emit("cw_click", e);
return e;
}

get interface () {
return {
exportImage: (...args) => this.exportImage(...args),
contrast_slider: this.contrast_slider,
saturation_slider: this.saturation_slider,
ccw: this.ccw,
cw: this.cw,
hue_slider: this.hue_slider,
brightness_slider: this.brightness_slider,
ccwClick: (...args) => this.ccwClick(...args),
cwClick: (...args) => this.cwClick(...args),
};
}

build () {
const $ = this;
const w1 = new Column();
const w2 = w1.slot;
const w3 = new Text();
const w4 = w3.slot;
const w5 = new Bloom.Parts([`Image Editor`,]);
w4.appendChild(w5);
w3.build();
w2.appendChild(w3);
const w6 = new Row();
const w7 = w6.slot;
const w8 = new Slider();
w8.templateId = "brightness_slider";
w8.setAttribute("min", new Bloom.Derived(() => 0));
w8.setAttribute("max", new Bloom.Derived(() => 100));
w8.setAttribute("step", new Bloom.Derived(() => 1));
w8.value = new Bloom.Derived({
get: () => this.brightness.value,
set: value => this.brightness.value = value
});
w8.build();
this.brightness_slider = w8.interface;
w7.appendChild(w8);
const w9 = new Text();
const w10 = w9.slot;
const w11 = new Bloom.Parts([new Bloom.Derived(() => `${this.brightness.value}`),`%`,]);
w10.appendChild(w11);
w9.build();
w7.appendChild(w9);
w6.build();
w2.appendChild(w6);
const w12 = new Row();
const w13 = w12.slot;
const w14 = new Slider();
w14.templateId = "contrast_slider";
w14.setAttribute("min", new Bloom.Derived(() => 0));
w14.setAttribute("max", new Bloom.Derived(() => 100));
w14.setAttribute("step", new Bloom.Derived(() => 1));
w14.value = new Bloom.Derived({
get: () => this.contrast.value,
set: value => this.contrast.value = value
});
w14.build();
this.contrast_slider = w14.interface;
w13.appendChild(w14);
const w15 = new Text();
const w16 = w15.slot;
const w17 = new Bloom.Parts([new Bloom.Derived(() => `${this.contrast.value}`),`%`,]);
w16.appendChild(w17);
w15.build();
w13.appendChild(w15);
w12.build();
w2.appendChild(w12);
const w18 = new Row();
const w19 = w18.slot;
const w20 = new Slider();
w20.templateId = "saturation_slider";
w20.setAttribute("min", new Bloom.Derived(() => 0));
w20.setAttribute("max", new Bloom.Derived(() => 100));
w20.setAttribute("step", new Bloom.Derived(() => 1));
w20.value = new Bloom.Derived({
get: () => this.saturation.value,
set: value => this.saturation.value = value
});
w20.build();
this.saturation_slider = w20.interface;
w19.appendChild(w20);
const w21 = new Text();
const w22 = w21.slot;
const w23 = new Bloom.Parts([new Bloom.Derived(() => `${this.saturation.value}`),`%`,]);
w22.appendChild(w23);
w21.build();
w19.appendChild(w21);
w18.build();
w2.appendChild(w18);
const w24 = new Row();
const w25 = w24.slot;
const w26 = new Slider();
w26.templateId = "hue_slider";
w26.setAttribute("min", new Bloom.Derived(() => 0));
w26.setAttribute("max", new Bloom.Derived(() => 100));
w26.setAttribute("step", new Bloom.Derived(() => 0.5));
w26.value = new Bloom.Derived({
get: () => this.hue.value,
set: value => this.hue.value = value
});
w26.build();
this.hue_slider = w26.interface;
w25.appendChild(w26);
const w27 = new Text();
const w28 = w27.slot;
const w29 = new Bloom.Parts([new Bloom.Derived(() => `${this.hue.value}`),`%`,]);
w28.appendChild(w29);
w27.build();
w25.appendChild(w27);
w24.build();
w2.appendChild(w24);
const w30 = new Row();
const w31 = w30.slot;
const w32 = new Button();
w32.templateId = "cw";
$._cleanup.push(w32.events.on("click", (e) => {this.cwClick(e)}));
const w33 = w32.slot;
const w34 = new Bloom.Parts([`\n      CW\n      `,]);
w33.appendChild(w34);
w32.build();
this.cw = w32.interface;
w31.appendChild(w32);
const w35 = new Button();
w35.templateId = "ccw";
$._cleanup.push(w35.events.on("click", (e) => {this.ccwClick(e)}));
const w36 = w35.slot;
const w37 = new Bloom.Parts([`\n      CCW\n      `,]);
w36.appendChild(w37);
w35.build();
this.ccw = w35.interface;
w31.appendChild(w35);
w30.build();
w2.appendChild(w30);
w1.build();
this.appendChild(w1);

}
}
