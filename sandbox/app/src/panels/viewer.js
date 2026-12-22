import * as Bloom from "../bloom.js"



export default class Viewer extends Bloom.Panel {
constructor() {
super('viewer');
this.setClasses("BLOOM-INTRINSIC", "b-viewer");
this.imageSource = new Bloom.State(undefined);
this.updateImage = this.updateImage.bind(this);
this.events = new Bloom.PanelEventMap([]);

}
updateImage(data){
    this.imageSource.value = `data:image/jpeg;base64,${data.image}`;
  }

get interface () {
return {
updateImage: (...args) => this.updateImage(...args),
};
}

build () {
const $ = this;
const w1 = new Bloom.Platform("img");
w1.setAttribute("src", new Bloom.Derived(() => this.imageSource.value));
w1.setAttribute("class", new Bloom.Derived(() => `image`));
w1.build();
this.appendChild(w1);

super.build();
}
}
