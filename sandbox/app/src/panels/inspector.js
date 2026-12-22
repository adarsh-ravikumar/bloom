import * as Bloom from "../bloom.js"

import Slider from "@widgets/slider.js"
import Button from "@widgets/button.js"
import Column from "@widgets/column.js"
import Text from "@widgets/text.js"
import Row from "@widgets/row.js"


export default class Inspector extends Bloom.Panel {
constructor() {
super('inspector');
this.setClasses("BLOOM-INTRINSIC", "b-inspector");
this.saturation = new Bloom.State(0);
this.contrast_slider = undefined; // WIDGET BINDING
this.hue = new Bloom.State(0);
this.saturationSliderChange = this.saturationSliderChange.bind(this);
this.cwClick = this.cwClick.bind(this);
this.contrastSliderChange = this.contrastSliderChange.bind(this);
this.ccwClick = this.ccwClick.bind(this);
this.brightness_slider = undefined; // WIDGET BINDING
this.brightnessSliderChange = this.brightnessSliderChange.bind(this);
this.cw = undefined; // WIDGET BINDING
this.contrast = new Bloom.State(0);
this.brightness = new Bloom.State(0);
this.saturation_slider = undefined; // WIDGET BINDING
this.ccw = undefined; // WIDGET BINDING
this.events = new Bloom.PanelEventMap(["saturation_slider_change", "cw_click", "contrast_slider_change", "ccw_click", "brightness_slider_change", ]);

}
saturationSliderChange(e) {
this.events.emit(this.id, "saturation_slider_change", e);
return e;
}
cwClick(e) {
this.events.emit(this.id, "cw_click", e);
return e;
}
contrastSliderChange(e) {
this.events.emit(this.id, "contrast_slider_change", e);
return e;
}
ccwClick(e) {
this.events.emit(this.id, "ccw_click", e);
return e;
}
brightnessSliderChange(e) {
this.events.emit(this.id, "brightness_slider_change", e);
return e;
}

get interface () {
return {
contrast_slider: this.contrast_slider,
saturationSliderChange: (...args) => this.saturationSliderChange(...args),
cwClick: (...args) => this.cwClick(...args),
contrastSliderChange: (...args) => this.contrastSliderChange(...args),
ccwClick: (...args) => this.ccwClick(...args),
brightness_slider: this.brightness_slider,
brightnessSliderChange: (...args) => this.brightnessSliderChange(...args),
cw: this.cw,
saturation_slider: this.saturation_slider,
ccw: this.ccw,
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
const w6 = new Slider();
w6.templateId = "brightness_slider";
$._cleanup.push(w6.events.on("change", (e) => {this.brightnessSliderChange(e)}));
w6.value = new Bloom.Derived({
get: () => this.brightness.value,
set: value => this.brightness.value = value
});
const w7 = w6.slot;
const w8 = new Bloom.Parts([`\n    Brightness\n  `,]);
w7.appendChild(w8);
w6.build();
this.brightness_slider = w6.interface;
w2.appendChild(w6);
const w9 = new Slider();
w9.templateId = "contrast_slider";
$._cleanup.push(w9.events.on("change", (e) => {this.contrastSliderChange(e)}));
w9.value = new Bloom.Derived({
get: () => this.contrast.value,
set: value => this.contrast.value = value
});
const w10 = w9.slot;
const w11 = new Bloom.Parts([`\n    Contrast\n  `,]);
w10.appendChild(w11);
w9.build();
this.contrast_slider = w9.interface;
w2.appendChild(w9);
const w12 = new Slider();
w12.templateId = "saturation_slider";
$._cleanup.push(w12.events.on("change", (e) => {this.saturationSliderChange(e)}));
w12.value = new Bloom.Derived({
get: () => this.saturation.value,
set: value => this.saturation.value = value
});
const w13 = w12.slot;
const w14 = new Bloom.Parts([`\n    Saturation\n  `,]);
w13.appendChild(w14);
w12.build();
this.saturation_slider = w12.interface;
w2.appendChild(w12);
const w15 = new Row();
const w16 = w15.slot;
const w17 = new Button();
w17.templateId = "cw";
$._cleanup.push(w17.events.on("click", (e) => {this.cwClick(e)}));
const w18 = w17.slot;
const w19 = new Bloom.Parts([`\n      CW\n      `,]);
w18.appendChild(w19);
w17.build();
this.cw = w17.interface;
w16.appendChild(w17);
const w20 = new Button();
w20.templateId = "ccw";
$._cleanup.push(w20.events.on("click", (e) => {this.ccwClick(e)}));
const w21 = w20.slot;
const w22 = new Bloom.Parts([`\n      CCW\n      `,]);
w21.appendChild(w22);
w20.build();
this.ccw = w20.interface;
w16.appendChild(w20);
w15.build();
w2.appendChild(w15);
w1.build();
this.appendChild(w1);

super.build();
}
}
